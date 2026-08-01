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
import { JournalistService } from './journalist.service';
import { CreateJournalistDto } from './dto/create-journalist.dto';
import { UpdateJournalistDto } from './dto/update-journalist.dto';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CloudUploadService } from '../shared/cloudinary.service';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission } from '@prisma/client';

@ApiTags('journalist')
@Controller('journalist')
export class JournalistController {
  constructor(
    private readonly journalistService: JournalistService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}

  @Get('articles/user/:userId')
  @HttpCode(200)
  async findAllByUser(@Param('userId') userId: string) {
    const result = await this.journalistService.findAllByUserId(userId);
    return new ResponseDto({
      data: result,
      message: 'User articles fetched successfully',
      statusCode: 200,
    });
  }

  @Get('articles/:id')
  @HttpCode(200)
  async findOne(@Param('id') id: string) {
    const result = await this.journalistService.findOne(id);
    return new ResponseDto({
      data: result,
      message: 'Article detail fetched successfully',
      statusCode: 200,
    });
  }

  @Post('articles')
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createForUser(
    @UserData() userData: AuthorizedMetadata,
    @Body() createJournalistDto: CreateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      createJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    const result = await this.journalistService.create(
      createJournalistDto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Article created successfully',
      statusCode: 200,
    });
  }

  @Patch('articles/:id')
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateForUser(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
    @Body() updateJournalistDto: UpdateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      updateJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    const result = await this.journalistService.update(
      id,
      updateJournalistDto,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Article updated successfully',
      statusCode: 200,
    });
  }

  @Delete('articles/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async removeForUser(
    @UserData() userData: AuthorizedMetadata,
    @Param('id') id: string,
  ) {
    const result = await this.journalistService.remove(
      id,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Article deleted successfully',
      statusCode: 200,
    });
  }

  @Post('manage/articles/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createByAdmin(
    @Param('userId') userId: string,
    @Body() createJournalistDto: CreateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      createJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    const result = await this.journalistService.create(
      createJournalistDto,
      userId,
    );
    return new ResponseDto({
      data: result,
      message: 'Article created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('manage/articles/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateByAdmin(
    @Param('id') id: string,
    @Body() updateJournalistDto: UpdateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      updateJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    const result = await this.journalistService.update(id, updateJournalistDto);
    return new ResponseDto({
      data: result,
      message: 'Article updated by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('manage/articles/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  @HttpCode(200)
  async removeByAdmin(@Param('id') id: string) {
    const result = await this.journalistService.remove(id);
    return new ResponseDto({
      data: result,
      message: 'Article deleted by admin successfully',
      statusCode: 200,
    });
  }
}
