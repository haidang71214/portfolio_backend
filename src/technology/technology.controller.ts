import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  NotFoundException,
} from '@nestjs/common';
import { TechnologyService } from './technology.service';

import { CreateProjectDto } from './dto/CreateProject';

import { UpdateProjectDto } from './dto/UpdateProject';

import { ImageFile } from '../shared/image-upload';
import { CloudUploadService } from '../shared/cloudinary.service';
import { createAndUpdateImages } from './dto/create-technology.dto';
import { CreateTechStackDto } from './dto/createTechStack';
import { RedisService } from '../redis/redis.service';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission } from '@prisma/client';

/** Hidden projects are for their owner and for admins */
const canSeeHidden = (
  viewer: AuthorizedMetadata | undefined,
  owner: string | null,
) => !!viewer && (viewer.userId === owner || viewer.user?.role === 'admin');

@Controller('technology')
export class TechnologyController {
  constructor(
    private readonly technologyService: TechnologyService,
    private readonly cloudynaryService: CloudUploadService,
    private readonly redisService: RedisService,
  ) {}

  @Post('project')
  @Authorization({ secured: true })
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async createProjectUser(
    @Body() createTechnologyDto: CreateProjectDto,
    @UserData() userData: AuthorizedMetadata,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      createTechnologyDto.images_url = (await res_images).secure_url;
    }
    const result = await this.technologyService.create(
      userData.userId ?? '',
      createTechnologyDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Project created successfully',
      statusCode: 200,
    });
  }

  @Patch('project/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async updateProject(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @UserData() userData: AuthorizedMetadata,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    delete dto.images_url;
    if (file) {
      const uploaded = await this.cloudynaryService.uploadImage(file, 'image');
      dto.images_url = uploaded.secure_url;
    }
    const result = await this.technologyService.updateProject(
      userData.userId ?? '',
      id,
      dto,
    );
    return new ResponseDto({
      data: result,
      message: 'Project updated successfully',
      statusCode: 200,
    });
  }

  @Delete('project/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async deleteProject(
    @Param('id') id: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.technologyService.deleteProject(
      userData.userId ?? '',
      id,
    );
    return new ResponseDto({
      data: result,
      message: 'Project deleted successfully',
      statusCode: 200,
    });
  }

  @Post('manage/project/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async createProjectAdmin(
    @Body() createTechnologyDto: CreateProjectDto,
    @Param('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      createTechnologyDto.images_url = (await res_images).secure_url;
    }
    const result = await this.technologyService.create(
      userId,
      createTechnologyDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Project created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Get('project/user/:userId')
  @HttpCode(200)
  @Authorization({ optional: true })
  async findAll(
    @Param('userId') id: string,
    @UserData({ optional: true }) viewer?: AuthorizedMetadata,
  ) {
    const all = await this.technologyService.findAll(id);
    const result = canSeeHidden(viewer, id)
      ? all
      : all.filter((project) => project.is_active);
    return new ResponseDto({
      data: result,
      message: 'All projects fetched successfully',
      statusCode: 200,
    });
  }

  @Get('project/:id')
  @Authorization({ optional: true })
  async findOne(
    @Param('id') id: string,
    @UserData({ optional: true }) viewer?: AuthorizedMetadata,
  ) {
    const result = await this.technologyService.findOne(id);
    if (!result.is_active && !canSeeHidden(viewer, result.user_id)) {
      throw new NotFoundException('Không tìm thấy dự án');
    }
    return new ResponseDto({
      data: result,
      message: 'Project fetched successfully',
      statusCode: 200,
    });
  }

  @Post('project/images/:projectId')
  @Authorization({ secured: true })
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async update(
    @Param('projectId') id: string,
    @Body() updateTechnologyDto: createAndUpdateImages,
    @UserData() userData: AuthorizedMetadata,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // Link do người gửi tự điền có thể trỏ tới ảnh của người khác
    delete updateTechnologyDto.images_url;
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      updateTechnologyDto.images_url = (await res_images).secure_url;
    }
    const result = await this.technologyService.CreateProjectImages(
      userData.userId ?? '',
      id,
      updateTechnologyDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Project images added successfully',
      statusCode: 200,
    });
  }

  @Post('manage/project/images/:projectId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async adminUpdate(
    @Param('projectId') id: string,
    @Body() updateTechnologyDto: createAndUpdateImages,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      updateTechnologyDto.images_url = (await res_images).secure_url;
    }

    const result = await this.technologyService.CreateProjectImages(
      undefined,
      id,
      updateTechnologyDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Project images added by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('project/images/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async removeImages(
    @Param('id') id: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.technologyService.remove(
      userData.userId ?? '',
      id,
    );
    return new ResponseDto({
      data: result,
      message: 'Project image deleted successfully',
      statusCode: 200,
    });
  }
  @Delete('manage/project/images/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  @HttpCode(200)
  async removeImagesAdmin(@Param('id') id: string) {
    const result = await this.technologyService.remove(undefined, id);
    return new ResponseDto({
      data: result,
      message: 'Project image deleted by admin successfully',
      statusCode: 200,
    });
  }

  @Post('manage/techStack')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async createTechStack(
    @Body() createTechStack: CreateTechStackDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      createTechStack.icon_url = (await res_images).secure_url;
    }
    const result =
      await this.technologyService.createTechStack(createTechStack);
    return new ResponseDto({
      data: result,
      message: 'Tech stack created successfully',
      statusCode: 200,
    });
  }
  @Patch('manage/techStack/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  @UseInterceptors(ImageFile('image'))
  async updateTechStack(
    @Body() createTechStack: CreateTechStackDto,
    @UploadedFile() file: Express.Multer.File,
    @Param('id') id: string,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'image',
      );
      createTechStack.icon_url = res_images.secure_url;
    }
    const result = await this.technologyService.updateTechStack(
      id,
      createTechStack,
    );
    return new ResponseDto({
      data: result,
      message: 'Tech stack updated successfully',
      statusCode: 200,
    });
  }

  @Post('project/:projectId/techStack/:techStackId')
  @Authorization({ secured: true })
  @HttpCode(200)
  async addTechStack(
    @Param('projectId') projectId: string,
    @Param('techStackId') techStackId: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.technologyService.addTechStack(
      userData.userId ?? '',
      techStackId,
      projectId,
    );
    return new ResponseDto({
      data: result,
      message: 'Tech stack added to project successfully',
      statusCode: 200,
    });
  }

  @Delete('project/:projectId/techStack/:techStackId')
  @Authorization({ secured: true })
  @HttpCode(200)
  async removeTechStackFromProject(
    @Param('projectId') projectId: string,
    @Param('techStackId') techStackId: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.technologyService.removeTechStackFromProject(
      userData.userId ?? '',
      techStackId,
      projectId,
    );
    return new ResponseDto({
      data: result,
      message: 'Tech stack removed from project successfully',
      statusCode: 200,
    });
  }

  @Post('manage/project/:projectId/techStack/:techStackId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  async addTechStackAdmin(
    @Param('projectId') projectId: string,
    @Param('techStackId') techStackId: string,
  ) {
    const result = await this.technologyService.addTechStack(
      undefined,
      techStackId,
      projectId,
    );
    return new ResponseDto({
      data: result,
      message: 'Tech stack added to project by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('manage/project/:projectId/techStack/:techStackId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  async removeTechStackFromProjectAdmin(
    @Param('projectId') projectId: string,
    @Param('techStackId') techStackId: string,
  ) {
    const result = await this.technologyService.removeTechStackFromProject(
      undefined,
      techStackId,
      projectId,
    );
    return new ResponseDto({
      data: result,
      message: 'Tech stack removed from project by admin successfully',
      statusCode: 200,
    });
  }

  @Get('techStack')
  @HttpCode(200)
  async getAllStack() {
    const result = await this.technologyService.getAllStack();
    return new ResponseDto({
      data: result,
      message: 'All tech stacks fetched successfully',
      statusCode: 200,
    });
  }

  @Get('techStack/:id')
  @HttpCode(200)
  async getTechStackDetail(@Param('id') id: string) {
    const result = await this.technologyService.getTechStackDetail(id);
    return new ResponseDto({
      data: result,
      message: 'Tech stack detail fetched successfully',
      statusCode: 200,
    });
  }
}
