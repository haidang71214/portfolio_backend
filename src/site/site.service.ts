import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FESTIVALS, type FestivalDto, type FestivalId } from './festival.dto';

export type FestivalChoices = Partial<Record<FestivalId, FestivalDto>>;

@Injectable()
export class SiteService {
  constructor(private readonly prisma: PrismaService) {}

  /** Only what an admin changed. The website knows the dates and defaults. */
  async getFestivals(): Promise<FestivalChoices> {
    const row = await this.prisma.site_settings.findUnique({
      where: { id: 'festivals' },
    });
    return (row?.value ?? {}) as FestivalChoices;
  }

  async setFestival(id: string, choice: FestivalDto): Promise<FestivalChoices> {
    if (!FESTIVALS.includes(id as FestivalId)) {
      throw new NotFoundException('Không có dịp lễ này');
    }
    const { enabled, before, days } = choice;
    const next = {
      ...(await this.getFestivals()),
      [id]: { enabled, before, days },
    };
    await this.save('festivals', next as Prisma.InputJsonObject);
    return next;
  }

  /** Where visitors reach the website. Empty until an admin fills it in. */
  async getAddress(): Promise<string> {
    const row = await this.prisma.site_settings.findUnique({
      where: { id: 'address' },
    });
    return typeof row?.value === 'string' ? row.value : '';
  }

  async setAddress(address: string): Promise<string> {
    const origin = address && new URL(address).origin;
    await this.save('address', origin);
    return origin;
  }

  private save(id: string, value: Prisma.InputJsonValue) {
    return this.prisma.site_settings.upsert({
      where: { id },
      create: { id, value },
      update: { value },
    });
  }
}
