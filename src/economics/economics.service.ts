import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../utils/redis-key.until';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { CreateResearchDto } from './dto/create-research.dto';
import { UpdateResearchDto } from './dto/update-research.dto';

@Injectable()
export class EconomicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  // ==========================================
  //         BUSINESS ACHIEVEMENTS APIS
  // ==========================================

  async findAllAchievementsByUser(userId: string) {
    const cacheKey = RedisKeys.AchievementsByUserId(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.business_achievements.findMany({
        where: { user_id: userId },
        orderBy: { achieved_at: 'desc' },
      });
    });
  }

  async findOneAchievement(id: string) {
    const cacheKey = RedisKeys.AchievementDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const achievement = await this.prisma.business_achievements.findUnique({
        where: { id },
      });
      if (!achievement) {
        throw new NotFoundException(`Business achievement with ID ${id} not found`);
      }
      return achievement;
    });
  }

  async createAchievement(dto: CreateAchievementDto, userId: string) {
    const newAchievement = await this.prisma.business_achievements.create({
      data: {
        user_id: userId,
        title: dto.title,
        description: dto.description || null,
        metric_value: dto.metricValue || null,
        metric_unit: dto.metricUnit || null,
        achieved_at: dto.achievedAt ? new Date(dto.achievedAt) : null,
        organization: dto.organization || null,
        tags: dto.tags ? JSON.parse(JSON.stringify(dto.tags)) : null,
      },
    });

    await this.redisService.redisMaster.del(RedisKeys.AchievementsByUserId(userId));
    return newAchievement;
  }

  async updateAchievement(id: string, dto: UpdateAchievementDto, userId?: string) {
    let existing;
    if (userId) {
      existing = await this.prisma.business_achievements.findFirst({
        where: { id, user_id: userId },
      });
      if (!existing) {
        throw new NotFoundException(`Achievement not found or you do not have permission`);
      }
    } else {
      existing = await this.prisma.business_achievements.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException(`Achievement with ID ${id} not found`);
      }
    }

    const updateData: any = {};
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.metricValue !== undefined) updateData.metric_value = dto.metricValue;
    if (dto.metricUnit !== undefined) updateData.metric_unit = dto.metricUnit;
    if (dto.achievedAt !== undefined) {
      updateData.achieved_at = dto.achievedAt ? new Date(dto.achievedAt) : null;
    }
    if (dto.organization !== undefined) updateData.organization = dto.organization;
    if (dto.tags !== undefined) {
      updateData.tags = dto.tags ? JSON.parse(JSON.stringify(dto.tags)) : null;
    }

    const updated = await this.prisma.business_achievements.update({
      where: { id },
      data: updateData,
    });

    await this.redisService.redisMaster.del(RedisKeys.AchievementDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.AchievementsByUserId(existing.user_id));

    return updated;
  }

  async removeAchievement(id: string, userId?: string) {
    let existing;
    if (userId) {
      existing = await this.prisma.business_achievements.findFirst({
        where: { id, user_id: userId },
      });
      if (!existing) {
        throw new NotFoundException(`Achievement not found or you do not have permission`);
      }
    } else {
      existing = await this.prisma.business_achievements.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException(`Achievement with ID ${id} not found`);
      }
    }

    const deleted = await this.prisma.business_achievements.delete({
      where: { id },
    });

    await this.redisService.redisMaster.del(RedisKeys.AchievementDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.AchievementsByUserId(existing.user_id));

    return deleted;
  }

  // ==========================================
  //          ECONOMIC RESEARCH APIS
  // ==========================================

  async findAllResearchByUser(userId: string) {
    const cacheKey = RedisKeys.ResearchByUserId(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.economic_research.findMany({
        where: { user_id: userId },
        orderBy: { published_at: 'desc' },
      });
    });
  }

  async findOneResearch(id: string) {
    const cacheKey = RedisKeys.ResearchDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const research = await this.prisma.economic_research.findUnique({
        where: { id },
      });
      if (!research) {
        throw new NotFoundException(`Economic research with ID ${id} not found`);
      }
      return research;
    });
  }

  async createResearch(dto: CreateResearchDto, userId: string) {
    const newResearch = await this.prisma.economic_research.create({
      data: {
        user_id: userId,
        title: dto.title,
        organization: dto.organization || null,
        summary: dto.summary || null,
        file_url: dto.fileUrl || null,
        published_at: dto.publishedAt ? new Date(dto.publishedAt) : null,
        tags: dto.tags ? JSON.parse(JSON.stringify(dto.tags)) : null,
      },
    });

    await this.redisService.redisMaster.del(RedisKeys.ResearchByUserId(userId));
    return newResearch;
  }

  async updateResearch(id: string, dto: UpdateResearchDto, userId?: string) {
    let existing;
    if (userId) {
      existing = await this.prisma.economic_research.findFirst({
        where: { id, user_id: userId },
      });
      if (!existing) {
        throw new NotFoundException(`Research report not found or you do not have permission`);
      }
    } else {
      existing = await this.prisma.economic_research.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException(`Research report with ID ${id} not found`);
      }
    }

    const updateData: any = {};
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.organization !== undefined) updateData.organization = dto.organization;
    if (dto.summary !== undefined) updateData.summary = dto.summary;
    if (dto.fileUrl !== undefined) updateData.file_url = dto.fileUrl;
    if (dto.publishedAt !== undefined) {
      updateData.published_at = dto.publishedAt ? new Date(dto.publishedAt) : null;
    }
    if (dto.tags !== undefined) {
      updateData.tags = dto.tags ? JSON.parse(JSON.stringify(dto.tags)) : null;
    }

    const updated = await this.prisma.economic_research.update({
      where: { id },
      data: updateData,
    });

    await this.redisService.redisMaster.del(RedisKeys.ResearchDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.ResearchByUserId(existing.user_id));

    return updated;
  }

  async removeResearch(id: string, userId?: string) {
    let existing;
    if (userId) {
      existing = await this.prisma.economic_research.findFirst({
        where: { id, user_id: userId },
      });
      if (!existing) {
        throw new NotFoundException(`Research report not found or you do not have permission`);
      }
    } else {
      existing = await this.prisma.economic_research.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException(`Research report with ID ${id} not found`);
      }
    }

    const deleted = await this.prisma.economic_research.delete({
      where: { id },
    });

    await this.redisService.redisMaster.del(RedisKeys.ResearchDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.ResearchByUserId(existing.user_id));

    return deleted;
  }
}
