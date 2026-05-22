import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, UseInterceptors, UploadedFile, HttpCode } from '@nestjs/common';
import { EconomicsService } from './economics.service';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { CreateResearchDto } from './dto/create-research.dto';
import { UpdateResearchDto } from './dto/update-research.dto';
import { JwtAuthGuard } from '../auth/stratergy/jwt.guard';
import { RolesGuard } from '../auth/stratergy/role.guard';
import { Roles } from '../auth/decorator/role.decorator';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CloudUploadService } from '../shared/cloudinary.service';

@ApiTags('economics')
@Controller('economics')
export class EconomicsController {
  constructor(
    private readonly economicsService: EconomicsService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}

  // =========================================================================
  // ===================== BUSINESS ACHIEVEMENTS APIS ========================
  // =========================================================================

  // ==========================================
  //               PUBLIC APIS
  // ==========================================

  @Get('achievements/user/:userId')
  @HttpCode(200)
  findAllAchievementsByUser(@Param('userId') userId: string) {
    return this.economicsService.findAllAchievementsByUser(userId);
  }

  @Get('achievements/:id')
  @HttpCode(200)
  findOneAchievement(@Param('id') id: string) {
    return this.economicsService.findOneAchievement(id);
  }

  // ==========================================
  //            USER (ECONOMIST) APIS
  // ==========================================

  @Post('achievements')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  createAchievement(
    @Req() req,
    @Body() dto: CreateAchievementDto,
  ) {
    const { userId } = req.user;
    return this.economicsService.createAchievement(dto, userId);
  }

  @Patch('achievements/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  updateAchievement(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: UpdateAchievementDto,
  ) {
    const { userId } = req.user;
    return this.economicsService.updateAchievement(id, dto, userId);
  }

  @Delete('achievements/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  removeAchievement(@Req() req, @Param('id') id: string) {
    const { userId } = req.user;
    return this.economicsService.removeAchievement(id, userId);
  }

  // ==========================================
  //               ADMIN APIS
  // ==========================================

  @Post('manage/achievements/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @HttpCode(200)
  createAchievementByAdmin(
    @Param('userId') userId: string,
    @Body() dto: CreateAchievementDto,
  ) {
    return this.economicsService.createAchievement(dto, userId);
  }

  @Patch('manage/achievements/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @HttpCode(200)
  updateAchievementByAdmin(
    @Param('id') id: string,
    @Body() dto: UpdateAchievementDto,
  ) {
    return this.economicsService.updateAchievement(id, dto);
  }

  @Delete('manage/achievements/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @HttpCode(200)
  removeAchievementByAdmin(@Param('id') id: string) {
    return this.economicsService.removeAchievement(id);
  }

  // =========================================================================
  // ===================== ECONOMIC RESEARCH REPORT APIS =====================
  // =========================================================================

  // ==========================================
  //               PUBLIC APIS
  // ==========================================

  @Get('research/user/:userId')
  @HttpCode(200)
  findAllResearchByUser(@Param('userId') userId: string) {
    return this.economicsService.findAllResearchByUser(userId);
  }

  @Get('research/:id')
  @HttpCode(200)
  findOneResearch(@Param('id') id: string) {
    return this.economicsService.findOneResearch(id);
  }

  // ==========================================
  //            USER (ECONOMIST) APIS
  // ==========================================

  @Post('research')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createResearch(
    @Req() req,
    @Body() dto: CreateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const { userId } = req.user;
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'document');
      dto.fileUrl = uploadRes.secure_url;
    }
    return this.economicsService.createResearch(dto, userId);
  }

  @Patch('research/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateResearch(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: UpdateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const { userId } = req.user;
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'document');
      dto.fileUrl = uploadRes.secure_url;
    }
    return this.economicsService.updateResearch(id, dto, userId);
  }

  @Delete('research/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  async removeResearch(@Req() req, @Param('id') id: string) {
    const { userId } = req.user;
    return this.economicsService.removeResearch(id, userId);
  }

  // ==========================================
  //               ADMIN APIS
  // ==========================================

  @Post('manage/research/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async createResearchByAdmin(
    @Param('userId') userId: string,
    @Body() dto: CreateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'document');
      dto.fileUrl = uploadRes.secure_url;
    }
    return this.economicsService.createResearch(dto, userId);
  }

  @Patch('manage/research/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @HttpCode(200)
  async updateResearchByAdmin(
    @Param('id') id: string,
    @Body() dto: UpdateResearchDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const uploadRes = await this.cloudinaryService.uploadImage(file, 'document');
      dto.fileUrl = uploadRes.secure_url;
    }
    return this.economicsService.updateResearch(id, dto);
  }

  @Delete('manage/research/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @HttpCode(200)
  async removeResearchByAdmin(@Param('id') id: string) {
    return this.economicsService.removeResearch(id);
  }
}
