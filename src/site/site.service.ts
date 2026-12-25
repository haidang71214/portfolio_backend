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
    const value = next as Prisma.InputJsonObject;
    await this.prisma.site_settings.upsert({
      where: { id: 'festivals' },
      create: { id: 'festivals', value },
      update: { value },
    });
    return next;
  }
}
