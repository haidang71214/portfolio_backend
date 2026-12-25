import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/CreateProject';
import { UpdateProjectDto } from './dto/UpdateProject';
import { createAndUpdateImages } from './dto/create-technology.dto';
import { CloudUploadService } from '../shared/cloudinary.service';
import { CreateTechStackDto } from './dto/createTechStack';
import { UpdateTechStackDto } from './dto/UpdateTechStack';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';

// Multipart bodies carry every value as a string
const toNumber = (value: unknown) =>
  value === undefined || value === '' ? undefined : Number(value) || 0;
const toBoolean = (value: unknown) =>
  value === undefined ? undefined : value === true || value === 'true';
const emptyToNull = (value?: string) => (value === '' ? null : value);

@Injectable()
export class TechnologyService {
  private readonly logger = new Logger(TechnologyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudynaryService: CloudUploadService,
    private readonly redisService: RedisService,
  ) {}

  async create(user_id: string, createTechnologyDto: CreateProjectDto) {
    if (!(await this.prisma.users.findFirst({ where: { id: user_id } }))) {
      throw new NotFoundException('This User have not permissionn');
    }
    const res = await this.prisma.projects.create({
      data: {
        title: createTechnologyDto.title,
        description: createTechnologyDto.description,
        thumbnail: createTechnologyDto.images_url,
        demo_url: createTechnologyDto.demo_url,
        github_url_fe: createTechnologyDto.github_url_fe,
        github_url_be: createTechnologyDto.github_url_be,
        order_index: toNumber(createTechnologyDto.order_index),
        is_active: toBoolean(createTechnologyDto.is_active),
        user_id,
      },
    });

    await this.redisService.redis.del(RedisKeys.ProjectsByUserId(user_id));
    return res;
  }

  async updateProject(user_id: string, id: string, dto: UpdateProjectDto) {
    await this.findOwnProject(user_id, id);
    const res = await this.prisma.projects.update({
      where: { id },
      data: {
        title: dto.title,
        description: emptyToNull(dto.description),
        thumbnail: dto.images_url,
        demo_url: emptyToNull(dto.demo_url),
        github_url_fe: emptyToNull(dto.github_url_fe),
        github_url_be: emptyToNull(dto.github_url_be),
        order_index: toNumber(dto.order_index),
        is_active: toBoolean(dto.is_active),
      },
    });
    await this.clearProjectCache(user_id, id);
    return res;
  }

  async deleteProject(user_id: string, id: string) {
    await this.findOwnProject(user_id, id);
    const res = await this.prisma.projects.delete({ where: { id } });
    await this.clearProjectCache(user_id, id);
    return res;
  }

  private async findOwnProject(user_id: string, id: string) {
    const project = await this.prisma.projects.findFirst({
      where: { id, user_id },
    });
    if (!project) throw new NotFoundException('Không tìm thấy dự án này');
    return project;
  }

  private async clearProjectCache(user_id: string, id: string) {
    await this.redisService.redis.del(RedisKeys.ProjectDetail(id));
    await this.redisService.redis.del(RedisKeys.ProjectsByUserId(user_id));
  }

  async findAll(id: string) {
    const cacheKey = RedisKeys.ProjectsByUserId(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      await this.prisma.users.findFirstOrThrow({ where: { id } });
      const res = await this.prisma.projects.findMany({
        where: { user_id: id },
        orderBy: { order_index: 'asc' },
        select: {
          id: true,
          title: true,
          description: true,
          thumbnail: true,
          demo_url: true,
          github_url_be: true,
          github_url_fe: true,
          order_index: true,
          is_active: true,
          created_at: true,
        },
      });
      return res;
    });
  }

  async findOne(id: string) {
    const cacheKey = RedisKeys.ProjectDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.projects.findFirstOrThrow({
        where: { id },
        include: {
          project_images: true,
          project_tech_stack: {
            include: {
              tech_stack: true,
            },
          },
        },
      });
    });
  }

  async checkActive(userId: string | undefined, id: string) {
    if (userId) {
      await this.prisma.projects.findFirstOrThrow({
        where: {
          user_id: userId,
          id,
        },
      });
    } else {
      await this.prisma.projects.findFirstOrThrow({
        where: {
          id,
        },
      });
    }
    const res = await this.prisma.projects.findFirstOrThrow({ where: { id } });
    let updated;
    if (res.is_active) {
      updated = await this.prisma.projects.update({
        where: {
          id,
        },
        data: {
          is_active: false,
        },
      });
    } else {
      updated = await this.prisma.projects.update({
        where: { id },
        data: {
          is_active: true,
        },
      });
    }
    await this.redisService.redis.del(RedisKeys.ProjectDetail(id));
    if (updated.user_id) {
      await this.redisService.redis.del(
        RedisKeys.ProjectsByUserId(updated.user_id),
      );
    }
    return updated;
  }

  async CreateProjectImages(
    user_id: string | undefined,
    project_id: string,
    updateTechnologyDto: createAndUpdateImages,
  ) {
    if (!updateTechnologyDto.images_url) {
      throw new BadRequestException('You Should Update Image For This Fields.');
    }
    if (user_id) {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id, user_id },
      });
    } else {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id },
      });
    }
    const res = await this.prisma.project_images.create({
      data: {
        project_id,
        image_url: updateTechnologyDto.images_url,
        display_order: toNumber(updateTechnologyDto.display_order) ?? 0,
      },
    });
    await this.redisService.redis.del(RedisKeys.ProjectDetail(project_id));
    return res;
  }

  /** Cloudinary xoá theo public id, không theo link. Xoá file lỗi thì vẫn xoá dữ liệu */
  private async discardImage(url: string) {
    const publicId = /\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/.exec(url)?.[1];
    if (!publicId) return;
    try {
      await this.cloudynaryService.deleteImage(decodeURIComponent(publicId));
    } catch (error) {
      this.logger.warn(`Không xoá được ảnh ${publicId}: ${String(error)}`);
    }
  }

  async remove(user_id: string | undefined, id: string) {
    const resImages = await this.prisma.project_images.findFirstOrThrow({
      where: { id },
    });
    if (user_id) {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: resImages.project_id ?? '', user_id },
      });
    }
    await this.discardImage(resImages.image_url);
    const res = await this.prisma.project_images.delete({ where: { id } });
    if (resImages.project_id) {
      await this.redisService.redis.del(
        RedisKeys.ProjectDetail(resImages.project_id),
      );
    }
    return res;
  }

  async createTechStack(techstackDto: CreateTechStackDto) {
    const res = await this.prisma.tech_stack.create({
      data: {
        name: techstackDto.name,
        icon_url: techstackDto.icon_url,
        is_active: techstackDto.is_active || true,
      },
    });
    await this.redisService.redis.del(RedisKeys.AllTechStacks);
    return res;
  }

  async updateTechStack(techStackId: string, data: UpdateTechStackDto) {
    const checkStack = await this.prisma.tech_stack.findFirstOrThrow({
      where: { id: techStackId },
    });
    if (data.icon_url && data.icon_url !== checkStack.icon_url) {
      if (checkStack.icon_url) {
        await this.discardImage(checkStack.icon_url);
      }
    }

    const { ...result } = data;
    delete result.image;
    const res = await this.prisma.tech_stack.update({
      where: { id: techStackId },
      data: result,
    });
    await this.redisService.redis.del(RedisKeys.AllTechStacks);
    await this.redisService.redis.del(RedisKeys.TechStackDetail(techStackId));
    return res;
  }

  async addTechStack(
    user_id: string | undefined,
    id: string,
    project_id: string,
  ) {
    if (user_id) {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id, user_id },
      });
    } else {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id },
      });
    }
    const res = await this.prisma.project_tech_stack.create({
      data: {
        project_id,
        tech_id: id,
      },
    });
    await this.redisService.redis.del(RedisKeys.ProjectDetail(project_id));
    return res;
  }

  async removeTechStackFromProject(
    user_id: string | undefined,
    id: string,
    project_id: string,
  ) {
    if (user_id) {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id, user_id },
      });
    } else {
      await this.prisma.projects.findFirstOrThrow({
        where: { id: project_id },
      });
    }
    const res = await this.prisma.project_tech_stack.delete({
      where: {
        project_id_tech_id: {
          project_id,
          tech_id: id,
        },
      },
    });
    await this.redisService.redis.del(RedisKeys.ProjectDetail(project_id));
    return res;
  }

  async getAllStack() {
    const cacheKey = RedisKeys.AllTechStacks;
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const res = await this.prisma.tech_stack.findMany({
        where: {
          is_active: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
      return res;
    });
  }

  async getTechStackDetail(id: string) {
    const cacheKey = RedisKeys.TechStackDetail(id);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      return await this.prisma.tech_stack.findFirstOrThrow({
        where: { id },
      });
    });
  }
}
