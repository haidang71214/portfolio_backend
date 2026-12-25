import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import type { PageDoc } from '../builder/page-doc';
import { CONFIGURATION } from '../configurations';
import { FREE_DAYS, isPro } from '../pro/plan';
import type { VisitDto } from './stats.dto';
import { isBot, sourceOf, visitorMark, vnTime } from './visit';

export interface Visitor {
  ip: string;
  userAgent: string | undefined;
  userId: string | undefined;
}
type Kind = 'visit' | 'visitor' | 'section' | 'source' | 'device';
type Count = [kind: Kind, key: string, count: number];

const DAY = 24 * 3600;
/** Opening the page again within half an hour is still the same visit. */
const SAME_VISIT = 30 * 60;
const MAX_SECONDS = 600;

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  /** True when the visit counts, so the browser knows whether to go on. */
  async visit(slug: string, dto: VisitDto, visitor: Visitor): Promise<boolean> {
    const page = await this.countedPage(slug, visitor);
    if (!page) return false;
    const { redis } = this.redisService;
    const { day, hour } = vnTime(Date.now());
    const mark = await this.markOf(day, visitor);
    if (!mark) return false;
    // `once` stays empty when the key was already there
    const once = (key: string, seconds: number) =>
      redis.set(key, 1, 'EX', seconds, 'NX');

    if (!(await once(`stats:visit:${page.id}:${mark}`, SAME_VISIT))) {
      return true;
    }
    const counts: Count[] = [
      ['visit', String(hour), 1],
      ['device', dto.phone ? 'phone' : 'computer', 1],
    ];
    const own = [
      'localhost',
      CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN ?? '',
    ];
    counts.push(['source', sourceOf(dto.from, own), 1]);
    if (await once(`stats:visitor:${page.id}:${day}:${mark}`, DAY)) {
      counts.push(['visitor', '', 1]);
    }
    await this.add(page.id, day, counts);
    return true;
  }

  async read(
    slug: string,
    seconds: Record<string, unknown>,
    visitor: Visitor,
  ): Promise<void> {
    const page = await this.countedPage(slug, visitor);
    if (!page) return;
    const { day } = vnTime(Date.now());
    const mark = await this.markOf(day, visitor);
    const visiting =
      mark &&
      (await this.redisService.redis.get(`stats:visit:${page.id}:${mark}`));
    if (!visiting) return;
    // Only blocks that are on the page, and never more than ten minutes each
    const blocks = (page.published as unknown as PageDoc).blocks;
    const counts = blocks.flatMap(({ id }): Count[] => {
      const value = Object.hasOwn(seconds, id) ? Number(seconds[id]) : 0;
      return value >= 1
        ? [['section', id, Math.min(Math.round(value), MAX_SECONDS)]]
        : [];
    });
    await this.add(page.id, day, counts);
  }

  async report(userId: string, wanted: number) {
    const page = await this.ownPage(userId);
    const pro = isPro(page.user.pro_until);
    const days = pro ? wanted : FREE_DAYS;
    const today = Date.now();
    const list = Array.from(
      { length: days },
      (_, index) => vnTime(today - (days - 1 - index) * DAY * 1000).day,
    );
    const rows = await this.prisma.page_counts.findMany({
      where: { page_id: page.id, day: { gte: list[0] } },
    });
    const total = (kind: Kind) => {
      const sums = new Map<string, number>();
      for (const row of rows) {
        if (row.kind !== kind) continue;
        sums.set(row.key, (sums.get(row.key) ?? 0) + row.count);
      }
      return [...sums]
        .map(([key, count]) => ({ key, count }))
        .sort((a, b) => b.count - a.count);
    };
    const onDay = (day: string, kind: Kind) =>
      rows
        .filter((row) => row.day === day && row.kind === kind)
        .reduce((sum, row) => sum + row.count, 0);
    const blocks = (page.published as unknown as PageDoc | null)?.blocks ?? [];
    const read = total('section');

    return {
      pro,
      counting: page.count_visits,
      published: page.published !== null && page.is_public,
      days: list.map((day) => ({
        day,
        visits: onDay(day, 'visit'),
        visitors: onDay(day, 'visitor'),
      })),
      hours: total('visit').map(({ key, count }) => ({
        hour: Number(key),
        count,
      })),
      sections: blocks.flatMap(({ id, type, variant, props }) => {
        const seconds = read.find((item) => item.key === id)?.count;
        const title = typeof props.title === 'string' ? props.title : '';
        return seconds ? [{ id, type, variant, title, seconds }] : [];
      }),
      sources: total('source').slice(0, 8),
      devices: total('device'),
    };
  }

  async clear(userId: string) {
    const { id } = await this.ownPage(userId);
    await this.prisma.page_counts.deleteMany({ where: { page_id: id } });
  }

  private async ownPage(userId: string) {
    const page = await this.prisma.portfolio_pages.findUnique({
      where: { user_id: userId },
      include: { user: { select: { pro_until: true } } },
    });
    if (!page) throw new NotFoundException('Bạn chưa có trang portfolio');
    return page;
  }

  private async countedPage(slug: string, visitor: Visitor) {
    if (isBot(visitor.userAgent)) return null;
    const page = await this.prisma.portfolio_pages.findUnique({
      where: { slug: slug.toLowerCase() },
    });
    if (!page?.published || !page.is_public || !page.count_visits) return null;
    return page.user_id === visitor.userId ? null : page;
  }

  private async markOf(day: string, { ip, userAgent }: Visitor) {
    const { redis } = this.redisService;
    const key = `stats:salt:${day}`;
    await redis.set(key, randomUUID(), 'EX', 2 * DAY, 'NX');
    const salt = await redis.get(key);
    return salt && visitorMark(salt, ip, userAgent ?? '');
  }

  private async add(page_id: string, day: string, counts: Count[]) {
    await Promise.all(
      counts.map(([kind, key, count]) =>
        this.prisma.page_counts.upsert({
          where: { page_id_day_kind_key: { page_id, day, kind, key } },
          create: { page_id, day, kind, key, count },
          update: { count: { increment: count } },
        }),
      ),
    );
  }
}
