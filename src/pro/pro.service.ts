import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';
import { SiteService } from '../site/site.service';
import { DnsService } from './dns.service';
import {
  hostsToTry,
  isInside,
  parseHost,
  VERIFY_LABEL,
  verifyText,
} from './host';
import { isPro } from './plan';

type Claim = Prisma.page_domainsGetPayload<Record<string, never>>;

const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

@Injectable()
export class ProService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly site: SiteService,
    private readonly dns: DnsService,
    private readonly redisService: RedisService,
  ) {}

  async mine(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        pro_until: true,
        portfolio_page: { select: { domain: true } },
      },
    });
    const claim = user?.portfolio_page?.domain;
    return {
      pro: isPro(user?.pro_until),
      until: user?.pro_until ?? null,
      domain: claim ? await this.describe(claim) : null,
    };
  }

  async setPlan(userId: string, until: string | null) {
    try {
      const user = await this.prisma.users.update({
        where: { id: userId },
        data: { pro_until: until && new Date(until) },
        select: { id: true, pro_until: true },
      });
      await this.redisService.redis.del(RedisKeys.AllUser);
      return user;
    } catch {
      throw new NotFoundException('Không tìm thấy tài khoản này');
    }
  }

  async claim(userId: string, input: string) {
    const page = await this.proPage(userId);
    const host = parseHost(input);
    const main = await this.mainHost();
    if (main && isInside(host, main)) {
      throw new BadRequestException(
        'Đây là tên miền của DenDen, bạn dùng tên miền của mình nhé',
      );
    }
    if (page.domain?.host === host) return this.mine(userId);
    // A new token each time, so an old record never proves a new claim
    const claim = {
      host,
      token: randomBytes(16).toString('hex'),
      verified_host: null,
      verified_at: null,
    };
    await this.prisma.page_domains.upsert({
      where: { page_id: page.id },
      create: { page_id: page.id, ...claim },
      update: claim,
    });
    return this.mine(userId);
  }

  async check(userId: string) {
    const { domain } = await this.proPage(userId);
    if (!domain) throw new NotFoundException('Bạn chưa thêm tên miền nào');
    if (!domain.verified_host && (await this.isProven(domain))) {
      await this.release(domain);
      try {
        await this.prisma.page_domains.update({
          where: { page_id: domain.page_id, token: domain.token },
          data: { verified_host: domain.host, verified_at: new Date() },
        });
      } catch (error) {
        if (!isDuplicate(error)) throw error;
        throw new ConflictException(
          'Tên miền này đang gắn với một portfolio khác',
        );
      }
    }
    return this.mine(userId);
  }

  async remove(userId: string) {
    await this.prisma.page_domains.deleteMany({
      where: { page: { user_id: userId } },
    });
    return this.mine(userId);
  }

  /** Which portfolio a host opens. `host` is the one to show in the address bar. */
  async find(input: string): Promise<{ slug: string; host: string } | null> {
    const names = hostsToTry(input.toLowerCase());
    const found = await this.prisma.page_domains.findMany({
      where: {
        verified_host: { in: names },
        page: { user: { pro_until: { gt: new Date() } } },
      },
      select: { host: true, page: { select: { slug: true } } },
    });
    const best = names
      .map((name) => found.find((item) => item.host === name))
      .find(Boolean);
    return best ? { slug: best.page.slug, host: best.host } : null;
  }

  /** The proxy only asks for certificates of names this website answers to. */
  async mayHaveCertificate(host: string): Promise<boolean> {
    const main = await this.mainHost();
    if (main && (host === main || host === `www.${main}`)) return true;
    return !!(await this.find(host));
  }

  private async proPage(userId: string) {
    const page = await this.prisma.portfolio_pages.findUnique({
      where: { user_id: userId },
      select: {
        id: true,
        domain: true,
        user: { select: { pro_until: true } },
      },
    });
    if (!page) throw new NotFoundException('Bạn chưa có trang portfolio');
    if (!isPro(page.user.pro_until)) {
      throw new ForbiddenException('Tên miền riêng nằm trong gói Pro');
    }
    return page;
  }

  private async isProven({ host, token }: Pick<Claim, 'host' | 'token'>) {
    const records = await this.dns.txt(`${VERIFY_LABEL}.${host}`);
    return records.some((text) => text.trim() === verifyText(token));
  }

  /** A domain can change hands: the former owner loses it once their record is gone. */
  private async release({ host, page_id }: Claim) {
    const holder = await this.prisma.page_domains.findUnique({
      where: { verified_host: host },
    });
    if (!holder || holder.page_id === page_id) return;
    if (await this.isProven(holder)) return;
    await this.prisma.page_domains.update({
      where: { page_id: holder.page_id },
      data: { verified_host: null, verified_at: null },
    });
  }

  private async mainHost(): Promise<string> {
    const address = await this.site.getAddress();
    return address && new URL(address).hostname;
  }

  private async describe({ host, token, verified_host }: Claim) {
    const main = await this.mainHost();
    const [target, current] = main
      ? await Promise.all([this.dns.addresses(main), this.dns.addresses(host)])
      : [[], []];
    return {
      host,
      verified: !!verified_host,
      pointing: current.some((ip) => target.includes(ip)),
      txt: { name: `${VERIFY_LABEL}.${host}`, value: verifyText(token) },
      // Empty until the website itself is online
      target: main && { host: main, ip: target[0] ?? '' },
    };
  }
}
