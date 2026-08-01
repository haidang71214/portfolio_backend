import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/CreateProject';
import { createAndUpdateImages } from './dto/create-technology.dto';
import { CloudUploadService } from '../shared/cloudinary.service';
import { CreateTechStackDto } from './dto/createTechStack';
import { UpdateTechStackDto } from './dto/UpdateTechStack';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';

@Injectable()
export class TechnologyService {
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
        order_index: createTechnologyDto.order_index,
        is_active: createTechnologyDto.is_active,
        user_id,
      },
    });

    await this.redisService.redis.del(RedisKeys.ProjectsByUserId(user_id));
    return res;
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
        display_order: updateTechnologyDto.display_order || 0,
      },
    });
    await this.redisService.redis.del(RedisKeys.ProjectDetail(project_id));
    return res;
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
    await this.cloudynaryService.deleteImage(resImages.image_url);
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
        await this.cloudynaryService.deleteImage(checkStack.icon_url);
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
