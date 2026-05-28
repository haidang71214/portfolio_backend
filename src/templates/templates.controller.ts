import { Controller, Get, Post, Body, Patch, Param, Delete, UseInterceptors, UploadedFiles, UseGuards, Req } from '@nestjs/common';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { GrantTemplateDto } from './dto/grant-template.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/stratergy/jwt.guard';
import { RolesGuard } from '../auth/stratergy/role.guard';
import { Roles } from '../auth/decorator/role.decorator';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { KeyService } from '../key/key.service';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(
    private readonly templatesService: TemplatesService,
    private readonly jwtService: JwtService,
    private readonly keyService: KeyService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images'))
  create(
    @Body() createTemplateDto: CreateTemplateDto,
    @UploadedFiles() files?: Express.Multer.File[]
  ) {
    return this.templatesService.create(createTemplateDto, files);
  }

  @Get()
  async findAll(@Req() request: Request) {
    let isAdmin = false;
    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = this.jwtService.verify(token, {
          secret: this.keyService.getPublicKey(),
        });
        if (decoded?.data?.role === 'admin') {
          isAdmin = true;
        }
      } catch (error) {
        // Ignored
      }
    }
    return this.templatesService.findAll(isAdmin);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() request: Request) {
    let isAdmin = false;
    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = this.jwtService.verify(token, {
          secret: this.keyService.getPublicKey(),
        });
        if (decoded?.data?.role === 'admin') {
          isAdmin = true;
        }
      } catch (error) {
        // Ignored
      }
    }
    return this.templatesService.findOne(id, isAdmin);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images'))
  update(
    @Param('id') id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
    @UploadedFiles() files?: Express.Multer.File[]
  ) {
    return this.templatesService.update(id, updateTemplateDto, files);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  remove(@Param('id') id: string) {
    return this.templatesService.remove(id);
  }

  @Post('admin/grant')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  grantTemplate(@Body() grantTemplateDto: GrantTemplateDto) {
    return this.templatesService.grantTemplate(grantTemplateDto);
  }

  @Get('me/owned')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getOwnedTemplates(@Req() req) {
    const { userId } = req.user;
    return this.templatesService.getOwnedTemplates(userId);
  }
}
