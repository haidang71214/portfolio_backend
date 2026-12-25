import {
  Controller,
  Get,
  Body,
  Patch,
  Param,
  Query,
  BadRequestException,
  Delete,
  HttpCode,
  UseInterceptors,
  UploadedFile,
  Post,
} from '@nestjs/common';
import { ProfileService } from './profile.service';
import { UpdatePortfolioDto } from './dto/update-portfolio.dto';
import { ChangeThemeDto } from './dto/change-theme.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';

import { ApiConsumes } from '@nestjs/swagger';
import { UpsertCertificateDto } from './dto/upsert-certificate.dto';
import { ImageFile } from '../shared/image-upload';
import { CloudUploadService } from '../shared/cloudinary.service';
import { isOwnerOrAdmin } from '../shared/viewer';
import { UpsertExperienceDto } from './dto/experience';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission, type certificates } from '@prisma/client';

const publicCertificate = ({
  user_id: _owner,
  credential_id: _number,
  ...rest
}: certificates) => rest;

@Controller('profile')
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}

  @Get()
  @Authorization({ secured: true })
  @Permissons([Permission.USER_READ])
  @HttpCode(200)
  async findAll() {
    const result = await this.profileService.findAll();
    return new ResponseDto({
      data: result,
      message: 'All profiles fetched successfully',
      statusCode: 200,
    });
  }
  @Patch('me/portfolio')
  @Authorization({ secured: true })
  @HttpCode(200)
  async updateMyPortfolio(
    @UserData() userData: AuthorizedMetadata,
    @Body() updateDto: UpdatePortfolioDto,
  ) {
    const result = await this.profileService.upsertPortfolio(
      userData.userId ?? '',
      updateDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Personal portfolio updated successfully',
      statusCode: 200,
    });
  }

  @Patch('admin/portfolio/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.USER_UPDATE])
  @HttpCode(200)
  async adminUpdateUserPortfolio(
    @Param('userId') targetUserId: string,
    @Body() updateDto: UpdatePortfolioDto,
  ) {
    const result = await this.profileService.adminUpsertPortfolio(
      targetUserId,
      updateDto,
    );
    return new ResponseDto({
      data: result,
      message: 'Portfolio updated by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('me/theme')
  @Authorization({ secured: true })
  @HttpCode(200)
  async changeMyTheme(
    @UserData() userData: AuthorizedMetadata,
    @Body() changeThemeDto: ChangeThemeDto,
  ) {
    const result = await this.profileService.changeTheme(
      userData.userId ?? '',
      changeThemeDto.theme_id,
    );
    return new ResponseDto({
      data: result,
      message: 'Personal theme changed successfully',
      statusCode: 200,
    });
  }

  @Patch('admin/theme/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.USER_UPDATE])
  @HttpCode(200)
  async adminChangeTheme(
    @Param('userId') targetUserId: string,
    @Body() changeThemeDto: ChangeThemeDto,
  ) {
    const result = await this.profileService.adminChangeThemeForUser(
      targetUserId,
      changeThemeDto.theme_id,
    );
    return new ResponseDto({
      data: result,
      message: 'Theme changed for user by admin successfully',
      statusCode: 200,
    });
  }

  @Get(':id')
  @HttpCode(200)
  @Authorization({ optional: true })
  async findOne(
    @Param('id') id: string,
    @UserData({ optional: true }) viewer?: AuthorizedMetadata,
  ) {
    const { user, ...profile } = await this.profileService.findOne(id);
    const { email, ...person } = user;
    const result = {
      ...profile,
      user: isOwnerOrAdmin(viewer, id) ? { ...person, email } : person,
    };
    return new ResponseDto({
      data: result,
      message: 'Profile fetched successfully',
      statusCode: 200,
    });
  }

  @Post('me/skills')
  @Authorization({ secured: true })
  @HttpCode(201)
  async createMySkill(
    @UserData() userData: AuthorizedMetadata,
    @Body() upsertSkillDto: UpsertSkillDto,
  ) {
    const result = await this.profileService.upsertSkillUser(
      userData.userId ?? '',
      upsertSkillDto,
      '',
    );
    return new ResponseDto({
      data: result,
      message: 'Skill created successfully',
      statusCode: 201,
    });
  }

  @Patch('me/skills/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async updateMySkill(
    @UserData() userData: AuthorizedMetadata,
    @Body() upsertSkillDto: UpsertSkillDto,
    @Param('id') id: string,
  ) {
    const result = await this.profileService.upsertSkillUser(
      userData.userId ?? '',
      upsertSkillDto,
      id,
    );
    return new ResponseDto({
      data: result,
      message: 'Skill updated successfully',
      statusCode: 200,
    });
  }
  @Patch('manage/skills')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  async manageUpdateSkill(
    @Query('id') id: string,
    @Query('userId') userId: string,
    @Body() body: UpsertSkillDto,
  ) {
    if (!id) throw new BadRequestException('Skill ID is required');
    if (!userId) throw new BadRequestException('User ID is required');
    const result = await this.profileService.upsertSkillUser(userId, body, id);
    return new ResponseDto({
      data: result,
      message: 'Skill updated by admin successfully',
      statusCode: 200,
    });
  }

  @Get('skill/:userId')
  @HttpCode(200)
  async GetManageUser(@Param('userId') id: string) {
    const result = await this.profileService.getSkillUser(id);
    return new ResponseDto({
      data: result,
      message: 'User skills fetched successfully',
      statusCode: 200,
    });
  }
  @Delete('skill/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async deleteSkill(
    @Param('id') id: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const isAdmin = userData.user?.role === 'admin';
    const result = await this.profileService.deleteSkill(
      id,
      isAdmin ? undefined : (userData.userId ?? ''),
    );
    return new ResponseDto({
      data: result,
      message: 'Skill deleted successfully',
      statusCode: 200,
    });
  }
  @Get('certificate/:userId')
  @HttpCode(200)
  @Authorization({ optional: true })
  async getUserCert(
    @Param('userId') id: string,
    @UserData({ optional: true }) viewer?: AuthorizedMetadata,
  ) {
    const certificates = await this.profileService.getCertificateUser(id);
    const result = isOwnerOrAdmin(viewer, id)
      ? certificates
      : certificates.map(publicCertificate);
    return new ResponseDto({
      data: result,
      message: 'User certificates fetched successfully',
      statusCode: 200,
    });
  }

  @Get('certificate/detail/:id')
  @HttpCode(200)
  @Authorization({ optional: true })
  async getDetailCertificate(
    @Param('id') id: string,
    @UserData({ optional: true }) viewer?: AuthorizedMetadata,
  ) {
    const certificate = await this.profileService.getDetailCertificate(id);
    const result = isOwnerOrAdmin(viewer, certificate.user_id)
      ? certificate
      : publicCertificate(certificate);
    return new ResponseDto({
      data: result,
      message: 'Certificate detail fetched successfully',
      statusCode: 200,
    });
  }

  @Delete('manage/certificate/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  @HttpCode(200)
  async deleteCert(@Param('id') id: string) {
    const result = await this.profileService.deleteCertificate(id);
    return new ResponseDto({
      data: result,
      message: 'Certificate deleted by admin successfully',
      statusCode: 200,
    });
  }

  @Delete('certificate/:id')
  @Authorization({ secured: true })
  @HttpCode(200)
  async userDeleteCert(
    @Param('id') id: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.profileService.deleteCertificate(
      id,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Certificate deleted successfully',
      statusCode: 200,
    });
  }

  @Post('certificate')
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(ImageFile('image'))
  @HttpCode(200)
  async createShitCertificate(
    @UserData() userData: AuthorizedMetadata,
    @Body() dto: UpsertCertificateDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudinaryService.uploadImage(
        file,
        'image',
      );
      dto.image_url = res_images.secure_url;
    }
    const result = await this.profileService.upsertCertificateUser(
      userData.userId ?? '',
      dto,
    );
    return new ResponseDto({
      data: result,
      message: 'Certificate created successfully',
      statusCode: 200,
    });
  }
  @Patch('certificate')
  @Authorization({ secured: true })
  @UseInterceptors(ImageFile('image'))
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  async certificateUser(
    @UserData() userData: AuthorizedMetadata,
    @Body() dto: UpsertCertificateDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudinaryService.uploadImage(
        file,
        'image',
      );
      dto.image_url = res_images.secure_url;
    }
    const result = await this.profileService.upsertCertificateUser(
      userData.userId ?? '',
      dto,
    );
    return new ResponseDto({
      data: result,
      message: 'Certificate updated successfully',
      statusCode: 200,
    });
  }

  @Post('manage/certificate/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(ImageFile('image'))
  async certificateShitUserAdmin(
    @Param('userId') id: string,
    @Body() dto: UpsertCertificateDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudinaryService.uploadImage(
        file,
        'image',
      );
      dto.image_url = res_images.secure_url;
    }
    const result = await this.profileService.upsertCertificateUser(id, dto);
    return new ResponseDto({
      data: result,
      message: 'Certificate created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('manage/certificate/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(ImageFile('image'))
  async certificateUserAdmin(
    @Param('userId') id: string,
    @Body() dto: UpsertCertificateDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudinaryService.uploadImage(
        file,
        'image',
      );
      dto.image_url = res_images.secure_url;
    }
    const result = await this.profileService.upsertCertificateUser(id, dto);
    return new ResponseDto({
      data: result,
      message: 'Certificate updated for user by admin successfully',
      statusCode: 200,
    });
  }

  @Get('experience/:userId')
  @HttpCode(200)
  async getUserExperience(@Param('userId') id: string) {
    const result = await this.profileService.getExperienceUser(id);
    return new ResponseDto({
      data: result,
      message: 'User experiences fetched successfully',
      statusCode: 200,
    });
  }
  @Get('experience/detail/:id')
  @HttpCode(200)
  async detailExp(@Param('id') id: string) {
    const result = await this.profileService.getDetailExperience(id);
    return new ResponseDto({
      data: result,
      message: 'Experience detail fetched successfully',
      statusCode: 200,
    });
  }

  @Delete('experience/:id')
  @Authorization({ secured: true })
  async deleteFuckingExp(
    @Param('id') id: string,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.profileService.deleteExperience(
      id,
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Experience deleted successfully',
      statusCode: 200,
    });
  }
  @Delete('manager/experience/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  async heheDeleteExp(@Param('id') id: string) {
    const result = await this.profileService.deleteExperience(id);
    return new ResponseDto({
      data: result,
      message: 'Experience deleted by admin successfully',
      statusCode: 200,
    });
  }

  @Post('experience')
  @Authorization({ secured: true })
  async createExperienct(
    @Body() body: UpsertExperienceDto,
    @UserData() userData: AuthorizedMetadata,
  ) {
    const result = await this.profileService.upsertExperienceUser(
      userData.userId ?? '',
      body,
    );
    return new ResponseDto({
      data: result,
      message: 'Experience created successfully',
      statusCode: 200,
    });
  }

  @Post('manage/experience/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  async createExperienctadmin(
    @Body() body: UpsertExperienceDto,
    @Param('userId') userId: string,
  ) {
    const result = await this.profileService.upsertExperienceUser(userId, body);
    return new ResponseDto({
      data: result,
      message: 'Experience created for user by admin successfully',
      statusCode: 200,
    });
  }

  @Patch('experience')
  @Authorization({ secured: true })
  async updateExp(
    @UserData() userData: AuthorizedMetadata,
    @Body() body: UpsertExperienceDto,
  ) {
    const result = await this.profileService.upsertExperienceUser(
      userData.userId ?? '',
      body,
    );
    return new ResponseDto({
      data: result,
      message: 'Experience updated successfully',
      statusCode: 200,
    });
  }

  @Patch('experience/:userId')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  async updateExpa(
    @Param('userId') id: string,
    @Body() body: UpsertExperienceDto,
  ) {
    const result = await this.profileService.upsertExperienceUser(id, body);
    return new ResponseDto({
      data: result,
      message: 'Experience updated for user by admin successfully',
      statusCode: 200,
    });
  }
}
