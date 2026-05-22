import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, UseInterceptors, UploadedFile, HttpCode } from '@nestjs/common';
import { JournalistService } from './journalist.service';
import { CreateJournalistDto } from './dto/create-journalist.dto';
import { UpdateJournalistDto } from './dto/update-journalist.dto';
import { JwtAuthGuard } from '../auth/stratergy/jwt.guard';
import { RolesGuard } from '../auth/stratergy/role.guard';
import { Roles } from '../auth/decorator/role.decorator';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CloudUploadService } from '../shared/cloudinary.service';

@ApiTags('journalist')
@Controller('journalist')
export class JournalistController {
  constructor(
    private readonly journalistService: JournalistService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}


  @Get('articles/user/:userId')
  @HttpCode(200)
  findAllByUser(@Param('userId') userId: string) {
    return this.journalistService.findAllByUserId(userId);
  }

  @Get('articles/:id')
  @HttpCode(200)
  findOne(@Param('id') id: string) {
    return this.journalistService.findOne(id);
  }

  @Post('articles')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createForUser(
    @Req() req,
    @Body() createJournalistDto: CreateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const { userId } = req.user;
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      createJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    return this.journalistService.create(createJournalistDto, userId);
  }

  @Patch('articles/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateForUser(
    @Req() req,
    @Param('id') id: string,
    @Body() updateJournalistDto: UpdateJournalistDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const { userId } = req.user;
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'image');
      updateJournalistDto.thumbnailUrl = uploadRes.secure_url;
    }
    return this.journalistService.update(id, updateJournalistDto, userId);
  }

  @Delete('articles/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  async removeForUser(@Req() req, @Param('id') id: string) {
    const { userId } = req.user;
    return this.journalistService.remove(id, userId);
  }

  @Post('manage/articles/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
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
    return this.journalistService.create(createJournalistDto, userId);
  }

  @Patch('manage/articles/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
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
    return this.journalistService.update(id, updateJournalistDto);
  }

  @Delete('manage/articles/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @HttpCode(200)
  async removeByAdmin(@Param('id') id: string) {
    return this.journalistService.remove(id);
  }
}
