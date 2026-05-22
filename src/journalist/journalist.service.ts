import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateJournalistDto } from './dto/create-journalist.dto';
import { UpdateJournalistDto } from './dto/update-journalist.dto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../utils/redis-key.until';

@Injectable()
export class JournalistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  // ==========================================
  //               PUBLIC SERVICES
  // ==========================================

  async findAllByUserId(userId: string) {
    const cacheKey = RedisKeys.ArticlesByUserId(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.journalist_articles.findMany({
        where: { user_id: userId },
        orderBy: { published_at: 'desc' },
      });
    });
  }

  async findOne(id: string) {
    const cacheKey = RedisKeys.ArticleDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const article = await this.prisma.journalist_articles.findUnique({
        where: { id },
      });
      if (!article) {
        throw new NotFoundException(`Article with ID ${id} not found`);
      }
      return article;
    });
  }

  // ==========================================
  //               MUTATION SERVICES
  // ==========================================

  async create(createJournalistDto: CreateJournalistDto, userId: string) {
    const newArticle = await this.prisma.journalist_articles.create({
      data: {
        user_id: userId,
        title: createJournalistDto.title,
        summary: createJournalistDto.summary,
        content_url: createJournalistDto.contentUrl,
        publisher_name: createJournalistDto.publisherName,
        category: createJournalistDto.category || null,
        published_at: createJournalistDto.publishedAt ? new Date(createJournalistDto.publishedAt) : null,
        thumbnail_url: createJournalistDto.thumbnailUrl || null,
        tags: createJournalistDto.tags ? JSON.parse(JSON.stringify(createJournalistDto.tags)) : null,
      },
    });

    // Clear user articles list cache
    await this.redisService.redisMaster.del(RedisKeys.ArticlesByUserId(userId));
    return newArticle;
  }

  async update(id: string, updateJournalistDto: UpdateJournalistDto, userId?: string) {
    // 1. Check ownership or existence
    let existingArticle;
    if (userId) {
      existingArticle = await this.prisma.journalist_articles.findFirst({
        where: { id, user_id: userId },
      });
      if (!existingArticle) {
        throw new NotFoundException(`Article not found or you do not have permission to modify it`);
      }
    } else {
      existingArticle = await this.prisma.journalist_articles.findUnique({
        where: { id },
      });
      if (!existingArticle) {
        throw new NotFoundException(`Article with ID ${id} not found`);
      }
    }

    // 2. Prepare update data mapping from camelCase (DTO) to snake_case (DB schema)
    const updateData: any = {};
    if (updateJournalistDto.title !== undefined) updateData.title = updateJournalistDto.title;
    if (updateJournalistDto.summary !== undefined) updateData.summary = updateJournalistDto.summary;
    if (updateJournalistDto.contentUrl !== undefined) updateData.content_url = updateJournalistDto.contentUrl;
    if (updateJournalistDto.publisherName !== undefined) updateData.publisher_name = updateJournalistDto.publisherName;
    if (updateJournalistDto.category !== undefined) updateData.category = updateJournalistDto.category;
    if (updateJournalistDto.publishedAt !== undefined) {
      updateData.published_at = updateJournalistDto.publishedAt ? new Date(updateJournalistDto.publishedAt) : null;
    }
    if (updateJournalistDto.thumbnailUrl !== undefined) updateData.thumbnail_url = updateJournalistDto.thumbnailUrl;
    if (updateJournalistDto.tags !== undefined) {
      updateData.tags = updateJournalistDto.tags ? JSON.parse(JSON.stringify(updateJournalistDto.tags)) : null;
    }

    const updatedArticle = await this.prisma.journalist_articles.update({
      where: { id },
      data: updateData,
    });

    // 3. Invalidate Caches
    await this.redisService.redisMaster.del(RedisKeys.ArticleDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.ArticlesByUserId(existingArticle.user_id));

    return updatedArticle;
  }

  async remove(id: string, userId?: string) {
    // 1. Check ownership or existence
    let existingArticle;
    if (userId) {
      existingArticle = await this.prisma.journalist_articles.findFirst({
        where: { id, user_id: userId },
      });
      if (!existingArticle) {
        throw new NotFoundException(`Article not found or you do not have permission to delete it`);
      }
    } else {
      existingArticle = await this.prisma.journalist_articles.findUnique({
        where: { id },
      });
      if (!existingArticle) {
        throw new NotFoundException(`Article with ID ${id} not found`);
      }
    }

    // 2. Perform deletion
    const deletedArticle = await this.prisma.journalist_articles.delete({
      where: { id },
    });

    // 3. Invalidate Caches
    await this.redisService.redisMaster.del(RedisKeys.ArticleDetail(id));
    await this.redisService.redisMaster.del(RedisKeys.ArticlesByUserId(existingArticle.user_id));

    return deletedArticle;
  }
}
