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
} from '@nestjs/common';
import { EconomicsService } from './economics.service';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { CreateResearchDto } from './dto/create-research.dto';
import { UpdateResearchDto } from './dto/update-research.dto';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CloudUploadService } from '../shared/cloudinary.service';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission } from '@prisma/client';

@ApiTags('economics')
@Controller('economics')
export class EconomicsController {
  constructor(
    private readonly economicsService: EconomicsService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}

  @Get('achievements/user/:userId')
  @HttpCode(200)
  async findAllAchievementsByUser(@Param('userId') userId: string) {
    const result =
      await this.economicsService.findAllAchievementsByUser(userId);
    return new ResponseDto({
      data: result,
      message: 'User achievements fetched successfully',
      statusCode: 200,
    });
  }

  @Get('achievements/:id')
  @HttpCode(200)
  async findOneAchievement(@Param('id') id: string) {
    const result = await this.economicsService.findOneAchievement(id);
    return new ResponseDto({
      data: result,
      message: 'Achievement detail fetched successfully',
      statusCode: 200,
    });
  }

  @Post('achievements')
  @Authorization({ secured: true })
  @HttpCode(200)
  async createAchievement(
    @UserData() userData: AuthorizedMetadata,
    @Body() dto: CreateAchievementDto,
  ) {
    const result = await this.economicsService.createAchievement(
      dto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Achievement created successfully',
      statusCode: 200,
    });
  }

  @Patch('achievements/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async updateAchievement(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
    @Body() dto: UpdateAchievementDto,
  ) {
    const result = await this.economicsService.updateAchievement(
      id,
      dto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Achievement updated successfully',
      statusCode: 200,
    });
  }

  @Delete('achievements/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async removeAchievement(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
  ) {
    const result = await this.economicsService.removeAchievement(
      id,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Achievement deleted successfully',
      statusCode: 200,
    });
  }

  @Post('manage/achievements/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @HttpCode(200)
  async createAchievementByAdmin(
    @Param('userId') userId: string,
    @Body() dto: CreateAchievementDto,
  ) {
    const result = await this.economicsService.createAchievement(dto, userId);
    return new ResponseDto({
      data: result,
      message: 'Achievement created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('manage/achievements/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  async updateAchievementByAdmin(
    @Param('id') id: string,
    @Body() dto: UpdateAchievementDto,
  ) {
    const result = await this.economicsService.updateAchievement(id, dto);
    return new ResponseDto({
      data: result,
      message: 'Achievement updated by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('manage/achievements/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  @HttpCode(200)
  async removeAchievementByAdmin(@Param('id') id: string) {
    const result = await this.economicsService.removeAchievement(id);
    return new ResponseDto({
      data: result,
      message: 'Achievement deleted by admin successfully',
      statusCode: 200,
    });
  }

  @Get('research/user/:userId')
  @HttpCode(200)
  async findAllResearchByUser(@Param('userId') userId: string) {
    const result = await this.economicsService.findAllResearchByUser(userId);
    return new ResponseDto({
      data: result,
      message: 'User research list fetched successfully',
      statusCode: 200,
    });
  }

  @Get('research/:id')
  @HttpCode(200)
  async findOneResearch(@Param('id') id: string) {
    const result = await this.economicsService.findOneResearch(id);
    return new ResponseDto({
      data: result,
      message: 'Research detail fetched successfully',
      statusCode: 200,
    });
  }

  @Post('research')
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createResearch(
    @UserData() userData: AuthorizedMetadata,
    @Body() dto: CreateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        file,
        'document',
      );
      dto.fileUrl = uploadRes.secure_url;
    }
    const result = await this.economicsService.createResearch(
      dto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Research created successfully',
      statusCode: 200,
    });
  }

  @Patch('research/:id')
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateResearch(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
    @Body() dto: UpdateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        file,
        'document',
      );
      dto.fileUrl = uploadRes.secure_url;
    }
    const result = await this.economicsService.updateResearch(
      id,
      dto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Research updated successfully',
      statusCode: 200,
    });
  }

  @Delete('research/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async removeResearch(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
  ) {
    const result = await this.economicsService.removeResearch(
      id,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Research deleted successfully',
      statusCode: 200,
    });
  }

  @Post('manage/research/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createResearchByAdmin(
    @Param('userId') userId: string,
    @Body() dto: CreateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        file,
        'document',
      );
      dto.fileUrl = uploadRes.secure_url;
    }
    const result = await this.economicsService.createResearch(dto, userId);
    return new ResponseDto({
      data: result,
      message: 'Research created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('manage/research/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateResearchByAdmin(
    @Param('id') id: string,
    @Body() dto: UpdateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        file,
        'document',
      );
      dto.fileUrl = uploadRes.secure_url;
    }
    const result = await this.economicsService.updateResearch(id, dto);
    return new ResponseDto({
      data: result,
      message: 'Research updated by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('manage/research/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  @HttpCode(200)
  async removeResearchByAdmin(@Param('id') id: string) {
    const result = await this.economicsService.removeResearch(id);
    return new ResponseDto({
      data: result,
      message: 'Research deleted by admin successfully',
      statusCode: 200,
    });
  }
}
