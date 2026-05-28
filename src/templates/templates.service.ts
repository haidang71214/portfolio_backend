import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { GrantTemplateDto } from './dto/grant-template.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CloudUploadService } from '../shared/cloudinary.service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../utils/redis-key.until';

@Injectable()
export class TemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudUploadService,
    private readonly redisService: RedisService,
  ) {}

  async create(createTemplateDto: CreateTemplateDto, files?: Express.Multer.File[]) {
    // 1. Upload preview images to Cloudinary if provided
    let previewImages: string[] = [];
    if (files && files.length > 0) {
      const uploadResults = await this.cloudinaryService.uploadMultipleImages(files, 'templates');
      previewImages = uploadResults.map((res) => res.secure_url);
    }

    // 2. Parse defaultConfig JSON string
    let parsedConfig = {};
    if (createTemplateDto.defaultConfig) {
      try {
        parsedConfig = JSON.parse(createTemplateDto.defaultConfig);
      } catch (error) {
        throw new BadRequestException('defaultConfig must be a valid JSON string');
      }
    }

    // 3. Create theme_templates record in MySQL
    const newTemplate = await this.prisma.theme_templates.create({
      data: {
        name: createTemplateDto.name,
        slug: createTemplateDto.slug,
        description: createTemplateDto.description,
        target_major: createTemplateDto.targetMajor as any,
        price: createTemplateDto.price !== undefined ? Number(createTemplateDto.price) : 0.0,
        stock_limit: (createTemplateDto.stockLimit !== undefined && createTemplateDto.stockLimit !== null && String(createTemplateDto.stockLimit).trim() !== "") ? Number(createTemplateDto.stockLimit) : null,
        default_config: parsedConfig,
        preview_images: previewImages,
        is_active: createTemplateDto.isActive !== undefined ? (String(createTemplateDto.isActive) === "true" || createTemplateDto.isActive === true) : true,
      },
    });

    await this.redisService.redisMaster.del(RedisKeys.AllTemplates);
    return newTemplate;
  }

  async findAll(isAdmin: boolean = false) {
    if (isAdmin) {
      return this.prisma.theme_templates.findMany();
    }
    const cacheKey = RedisKeys.AllTemplates;
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return this.prisma.theme_templates.findMany({
        where: {
          is_active: true,
        },
      });
    });
  }

  async findOne(id: string, isAdmin: boolean = false) {
    const cacheKey = RedisKeys.TemplateDetail(id);
    const template = await this.redisService.getOrSet(cacheKey, 3000, async () => {
      return this.prisma.theme_templates.findUnique({
        where: { id },
      });
    });
    if (!template) {
      throw new NotFoundException(`Template with ID "${id}" not found`);
    }
    if (!isAdmin && !template.is_active) {
      throw new NotFoundException(`Template with ID "${id}" not found`);
    }
    return template;
  }

  async update(id: string, updateTemplateDto: UpdateTemplateDto, files?: Express.Multer.File[]) {
    // 1. Check if template exists
    const template = await this.findOne(id, true);

    // 2. Upload new preview images if provided and append to existing ones
    let previewImages = (template.preview_images as string[]) || [];
    if (files && files.length > 0) {
      const uploadResults = await this.cloudinaryService.uploadMultipleImages(files, 'templates');
      const newImageUrls = uploadResults.map((res) => res.secure_url);
      previewImages = [...previewImages, ...newImageUrls];
    }

    // 3. Parse defaultConfig JSON string if updated
    let parsedConfig = template.default_config;
    if (updateTemplateDto.defaultConfig !== undefined) {
      try {
        parsedConfig = JSON.parse(updateTemplateDto.defaultConfig);
      } catch (error) {
        throw new BadRequestException('defaultConfig must be a valid JSON string');
      }
    }

    // 4. Update the database record
    const updated = await this.prisma.theme_templates.update({
      where: { id },
      data: {
        name: updateTemplateDto.name,
        slug: updateTemplateDto.slug,
        description: updateTemplateDto.description,
        target_major: updateTemplateDto.targetMajor as any,
        price: updateTemplateDto.price !== undefined ? Number(updateTemplateDto.price) : undefined,
        stock_limit: updateTemplateDto.stockLimit !== undefined ? ((updateTemplateDto.stockLimit !== null && String(updateTemplateDto.stockLimit).trim() !== "") ? Number(updateTemplateDto.stockLimit) : null) : undefined,
        default_config: parsedConfig ?? undefined,
        preview_images: previewImages,
        is_active: updateTemplateDto.isActive !== undefined ? (String(updateTemplateDto.isActive) === "true" || updateTemplateDto.isActive === true) : undefined,
      },
    });

    await this.redisService.redisMaster.del(RedisKeys.AllTemplates);
    await this.redisService.redisMaster.del(RedisKeys.TemplateDetail(id));
    return updated;
  }

  async remove(id: string) {
    // 1. Check if template exists
    const template = await this.findOne(id, true);

    // 2. Delete associated images from Cloudinary
    const images = (template.preview_images as string[]) || [];
    if (images.length > 0) {
      const publicIds = images
        .map((url) => this.extractPublicId(url))
        .filter((id): id is string => id !== null);

      if (publicIds.length > 0) {
        try {
          await this.cloudinaryService.deleteMultipleImages(publicIds);
        } catch (error) {
          console.error(`Failed to delete images from Cloudinary for template ${id}:`, error.message);
        }
      }
    }

    // 3. Delete record from database
    const deleted = await this.prisma.theme_templates.delete({
      where: { id },
    });

    await this.redisService.redisMaster.del(RedisKeys.AllTemplates);
    await this.redisService.redisMaster.del(RedisKeys.TemplateDetail(id));
    return deleted;
  }

  /**
   * Helper to extract the Cloudinary public ID from a secure URL.
   */
  private extractPublicId(url: string): string | null {
    const parts = url.split('/');
    const uploadIndex = parts.indexOf('upload');
    if (uploadIndex === -1 || uploadIndex + 2 >= parts.length) {
      return null;
    }
    const pathParts = parts.slice(uploadIndex + 2);
    const path = pathParts.join('/');
    const dotIndex = path.lastIndexOf('.');
    return dotIndex !== -1 ? path.substring(0, dotIndex) : path;
  }

  async grantTemplate(dto: GrantTemplateDto) {
    // 1. Find user by email
    const user = await this.prisma.users.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new NotFoundException(`Không tìm thấy người dùng với email "${dto.email}"`);
    }

    // 2. Find template by ID
    const template = await this.prisma.theme_templates.findUnique({
      where: { id: dto.themeId },
    });
    if (!template) {
      throw new NotFoundException(`Không tìm thấy template với ID "${dto.themeId}"`);
    }

    // 3. Parse expiresAt
    let expiresAtDate: Date | null = null;
    if (dto.expiresAt) {
      expiresAtDate = new Date(dto.expiresAt);
      if (isNaN(expiresAtDate.getTime())) {
        throw new BadRequestException('Định dạng ngày hết hạn expiresAt không hợp lệ');
      }
    }

    // 4. Create or update user_themes record
    const userTheme = await this.prisma.user_themes.upsert({
      where: {
        user_id_theme_id: {
          user_id: user.id,
          theme_id: template.id,
        },
      },
      update: {
        expires_at: expiresAtDate,
      },
      create: {
        user_id: user.id,
        theme_id: template.id,
        expires_at: expiresAtDate,
      },
    });

    await this.redisService.redisMaster.del(RedisKeys.OwnedTemplatesByUserId(user.id));

    return {
      message: `Đã cấp quyền sử dụng giao diện "${template.name}" cho người dùng "${user.email}" thành công!`,
      userTheme,
    };
  }

  async getOwnedTemplates(userId: string) {
    const cacheKey = RedisKeys.OwnedTemplatesByUserId(userId);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const userThemes = await this.prisma.user_themes.findMany({
        where: { user_id: userId },
        include: {
          theme: true, // Fetch associated template details
        },
        orderBy: {
          purchased_at: 'desc'
        }
      });

      // Map the results to return a clean structure for the frontend
      return userThemes.map(ut => ({
        id: ut.theme.id,
        name: ut.theme.name,
        slug: ut.theme.slug,
        description: ut.theme.description,
        preview_images: ut.theme.preview_images,
        price: ut.theme.price,
        target_major: ut.theme.target_major,
        purchased_at: ut.purchased_at,
        expires_at: ut.expires_at,
      }));
    });
  }
}

