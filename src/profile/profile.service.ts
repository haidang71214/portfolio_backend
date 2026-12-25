import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { theme_templates } from '@prisma/client';
import { UpdatePortfolioDto } from './dto/update-portfolio.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { UpsertCertificateDto } from './dto/upsert-certificate.dto';
import { UpsertExperienceDto } from './dto/experience';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';

const emptyToNull = (value?: string) => (value === '' ? null : value);

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  async findAll() {
    const cacheKey = RedisKeys.AllPortfolios;
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.user_portfolios.findMany();
    });
  }

  async findOne(userId: string) {
    const cacheKey = RedisKeys.PortfolioDetail(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.user_portfolios.findUnique({
        where: { user_id: userId },
        include: {
          user: {
            select: {
              username: true,
              email: true,
              images_url: true,
              major: true,
              created_at: true,
            },
          },
        },
      });
      if (!result) {
        throw new NotFoundException('Tài khoản này chưa có hồ sơ');
      }
      return result;
    });
  }

  async getMyPortfolio(userId: string) {
    const cacheKey = RedisKeys.PortfolioByUserId(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.user_portfolios.findUnique({
        where: { user_id: userId },
        include: { theme: true },
      });
    });
  }

  /** A paid template needs a grant in user_themes that has not run out */
  private async assertCanUse(userId: string, template: theme_templates | null) {
    if (!template || !template.is_active) {
      throw new NotFoundException(
        'Template không tồn tại hoặc chưa được kích hoạt',
      );
    }
    if (Number(template.price) <= 0) return;
    const owned = await this.prisma.user_themes.findUnique({
      where: { user_id_theme_id: { user_id: userId, theme_id: template.id } },
    });
    if (!owned || (owned.expires_at && owned.expires_at < new Date())) {
      throw new ForbiddenException('Bạn chưa có mẫu trả phí này');
    }
  }

  async upsertPortfolio(
    userId: string | undefined,
    updateDto: UpdatePortfolioDto,
  ) {
    if (!userId) {
      throw new BadRequestException(
        'User ID is required to update or create a portfolio',
      );
    }

    if (updateDto.theme_id) {
      const templateCheck = await this.prisma.theme_templates.findUnique({
        where: { id: updateDto.theme_id },
      });
      await this.assertCanUse(userId, templateCheck);
    }
    let defaultThemeId = updateDto.theme_id;
    if (!defaultThemeId) {
      const owner = await this.prisma.users.findUnique({
        where: { id: userId },
        select: { major: true },
      });
      const firstActiveTheme =
        (await this.prisma.theme_templates.findFirst({
          where: { is_active: true, target_major: owner?.major },
        })) ??
        (await this.prisma.theme_templates.findFirst({
          where: { is_active: true },
        }));
      // Pages from the builder need no old-style theme, so none is fine.
      defaultThemeId = firstActiveTheme?.id;
    }

    const existingPortfolio = await this.prisma.user_portfolios.findUnique({
      where: { user_id: userId },
    });

    // undefined keeps the stored value, an empty string clears it
    const details = {
      title: emptyToNull(updateDto.title),
      bio: emptyToNull(updateDto.bio),
      github: emptyToNull(updateDto.github),
      linkedin: emptyToNull(updateDto.linkedin),
      website: emptyToNull(updateDto.website),
      location: emptyToNull(updateDto.location),
    };

    let result;
    if (existingPortfolio) {
      result = await this.prisma.user_portfolios.update({
        where: { user_id: userId },
        data: {
          theme_id: updateDto.theme_id,
          ...details,
          ...(updateDto.custom_config !== undefined && {
            custom_config: updateDto.custom_config,
          }),
        },
      });
    } else {
      result = await this.prisma.user_portfolios.create({
        data: {
          user_id: userId,
          theme_id: defaultThemeId,
          ...details,
          ...(updateDto.custom_config !== undefined && {
            custom_config: updateDto.custom_config,
          }),
        },
      });
    }

    await this.redisService.redis.del(RedisKeys.AllPortfolios);
    await this.redisService.redis.del(RedisKeys.PortfolioByUserId(userId));
    await this.redisService.redis.del(RedisKeys.PortfolioDetail(userId));
    return result;
  }

  async adminUpsertPortfolio(
    targetUserId: string,
    updateDto: UpdatePortfolioDto,
  ) {
    return this.upsertPortfolio(targetUserId, updateDto);
  }

  async changeTheme(userId: string | undefined, newThemeId: string) {
    if (!userId) {
      throw new BadRequestException('User ID is required to change theme');
    }

    const templateCheck = await this.prisma.theme_templates.findUnique({
      where: { id: newThemeId },
    });
    await this.assertCanUse(userId, templateCheck);
    const existingPortfolio = await this.prisma.user_portfolios.findUnique({
      where: { user_id: userId },
    });

    let result;
    if (existingPortfolio) {
      result = await this.prisma.user_portfolios.update({
        where: { user_id: userId },
        data: { theme_id: newThemeId },
      });
    } else {
      result = await this.prisma.user_portfolios.create({
        data: { user_id: userId, theme_id: newThemeId },
      });
    }
    await this.redisService.redis.del(RedisKeys.AllPortfolios);
    if (userId) {
      await this.redisService.redis.del(RedisKeys.PortfolioByUserId(userId));
    }
    await this.redisService.redis.del(RedisKeys.PortfolioDetail(userId));
    return result;
  }

  async adminChangeThemeForUser(userId: string, newThemeId: string) {
    return this.changeTheme(userId, newThemeId);
  }

  async getSkillUser(user_id: string) {
    const cacheKey = RedisKeys.SkillsByUserId(user_id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.skills.findMany({ where: { user_id } });
      return result;
    });
  }
  async getDetailSkill(id: string) {
    const cacheKey = RedisKeys.SkillDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.skills.findFirstOrThrow({
        where: { id },
      });
      return result;
    });
  }

  async deleteSkill(id: string, user_id?: string) {
    if (user_id !== undefined) {
      const ownedSkill = await this.prisma.skills.findFirst({
        where: { id, user_id },
      });
      if (!ownedSkill) {
        throw new NotFoundException(
          'Skill not found or does not belong to user',
        );
      }
    }
    const result = await this.prisma.skills.delete({ where: { id } });
    await this.redisService.redis.del(RedisKeys.SkillDetail(id));
    if (result.user_id) {
      await this.redisService.redis.del(
        RedisKeys.SkillsByUserId(result.user_id),
      );
    }
    return result;
  }

  async upsertSkillUser(
    user_id: string | undefined,
    dto: UpsertSkillDto,
    id: string,
  ) {
    if (id) {
      if (user_id) {
        const existingSkill = await this.prisma.skills.findFirst({
          where: { id, user_id },
        });
        if (!existingSkill) {
          throw new NotFoundException(
            'Skill not found or does not belong to user',
          );
        }
      } else {
        await this.prisma.skills.findFirstOrThrow({ where: { id } });
      }

      const result = await this.prisma.skills.update({
        where: { id },
        data: {
          name: dto.name,
          level: dto.level,
          category: dto.category,
        },
      });
      await this.redisService.redis.del(RedisKeys.SkillDetail(id));
      if (result.user_id) {
        await this.redisService.redis.del(
          RedisKeys.SkillsByUserId(result.user_id),
        );
      }
      return result;
    }

    if (!user_id) {
      throw new BadRequestException('user_id is required to create a skill');
    }

    const result = await this.prisma.skills.create({
      data: {
        user_id,
        name: dto.name,
        level: dto.level,
        category: dto.category,
      },
    });
    await this.redisService.redis.del(RedisKeys.SkillsByUserId(user_id));
    return result;
  }

  async getCertificateUser(user_id: string) {
    const cacheKey = RedisKeys.CertificatesByUserId(user_id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.certificates.findMany({
        where: { user_id },
      });
      return result;
    });
  }

  async getDetailCertificate(id: string) {
    const cacheKey = RedisKeys.CertificateDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.certificates.findFirstOrThrow({
        where: { id },
      });
      return result;
    });
  }

  async deleteCertificate(id: string, user_id?: string) {
    let result;
    if (user_id) {
      const checkSert = await this.prisma.certificates.findFirst({
        where: { id, user_id },
      });
      if (!checkSert) {
        throw new NotFoundException(
          "you're not have permission with this certificate",
        );
      }
      result = await this.prisma.certificates.delete({
        where: { id },
      });
    } else {
      result = await this.prisma.certificates.delete({
        where: { id },
      });
    }

    await this.redisService.redis.del(RedisKeys.CertificateDetail(id));
    if (result.user_id) {
      await this.redisService.redis.del(
        RedisKeys.CertificatesByUserId(result.user_id),
      );
    }
    return result;
  }

  async upsertCertificateUser(
    user_id: string | undefined,
    dto: UpsertCertificateDto,
  ) {
    if (dto.id) {
      if (user_id) {
        const existingCert = await this.prisma.certificates.findFirst({
          where: { id: dto.id, user_id },
        });

        if (!existingCert) {
          throw new NotFoundException(
            'Certificate not found or does not belong to user',
          );
        }
      } else {
        await this.prisma.certificates.findFirstOrThrow({
          where: { id: dto.id },
        });
      }

      const result = await this.prisma.certificates.update({
        where: { id: dto.id },
        data: {
          name: dto.name,
          organization: emptyToNull(dto.organization),
          issue_date: dto.issue_date ? new Date(dto.issue_date) : null,
          expiration_date: dto.expiration_date
            ? new Date(dto.expiration_date)
            : null,
          credential_id: emptyToNull(dto.credential_id),
          credential_url: emptyToNull(dto.credential_url),
          image_url: dto.image_url,
        },
      });
      await this.redisService.redis.del(RedisKeys.CertificateDetail(dto.id));
      if (result.user_id) {
        await this.redisService.redis.del(
          RedisKeys.CertificatesByUserId(result.user_id),
        );
      }
      return result;
    }

    if (!user_id) {
      throw new BadRequestException(
        'user_id is required to create a certificate',
      );
    }

    const result = await this.prisma.certificates.create({
      data: {
        user_id,
        name: dto.name,
        organization: dto.organization,
        issue_date: dto.issue_date ? new Date(dto.issue_date) : null,
        expiration_date: dto.expiration_date
          ? new Date(dto.expiration_date)
          : null,
        credential_id: dto.credential_id,
        credential_url: dto.credential_url,
        image_url: dto.image_url,
      },
    });
    await this.redisService.redis.del(RedisKeys.CertificatesByUserId(user_id));
    return result;
  }

  async getExperienceUser(user_id: string) {
    const cacheKey = RedisKeys.ExperiencesByUserId(user_id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.experiences.findMany({
        where: { user_id },
        orderBy: { start_date: 'desc' },
      });
      return result;
    });
  }

  async getDetailExperience(id: string) {
    const cacheKey = RedisKeys.ExperienceDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const result = await this.prisma.experiences.findFirstOrThrow({
        where: { id },
      });
      return result;
    });
  }

  async deleteExperience(id: string, user_id?: string) {
    let result;
    if (user_id) {
      if (await this.prisma.experiences.findFirst({ where: { id, user_id } })) {
        result = await this.prisma.experiences.delete({
          where: { id },
        });
      } else {
        throw new ForbiddenException('Youre not have permission');
      }
    } else {
      result = await this.prisma.experiences.delete({
        where: { id },
      });
    }

    await this.redisService.redis.del(RedisKeys.ExperienceDetail(id));
    if (result.user_id) {
      await this.redisService.redis.del(
        RedisKeys.ExperiencesByUserId(result.user_id),
      );
    }
    return result;
  }

  async upsertExperienceUser(
    user_id: string | undefined,
    dto: UpsertExperienceDto,
  ) {
    if (dto.id) {
      if (user_id) {
        const existingExp = await this.prisma.experiences.findFirst({
          where: { id: dto.id, user_id },
        });

        if (!existingExp) {
          throw new NotFoundException(
            'Experience not found or does not belong to user',
          );
        }
      } else {
        await this.prisma.experiences.findFirstOrThrow({
          where: { id: dto.id },
        });
      }

      const result = await this.prisma.experiences.update({
        where: { id: dto.id },
        data: {
          company_name: dto.company_name,
          position: dto.position,
          start_date: new Date(dto.start_date),
          end_date: dto.end_date ? new Date(dto.end_date) : null,
          description: dto.description,
        },
      });
      await this.redisService.redis.del(RedisKeys.ExperienceDetail(dto.id));
      if (result.user_id) {
        await this.redisService.redis.del(
          RedisKeys.ExperiencesByUserId(result.user_id),
        );
      }
      return result;
    }

    if (!user_id) {
      throw new BadRequestException(
        'user_id is required to create an experience',
      );
    }

    const result = await this.prisma.experiences.create({
      data: {
        user_id,
        company_name: dto.company_name,
        position: dto.position,
        start_date: new Date(dto.start_date),
        end_date: dto.end_date ? new Date(dto.end_date) : null,
        description: dto.description,
      },
    });
    await this.redisService.redis.del(RedisKeys.ExperiencesByUserId(user_id));
    return result;
  }
}
