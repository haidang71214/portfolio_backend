import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { GrantTemplateDto } from './dto/grant-template.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission } from '@prisma/client';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Post()
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_CREATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images'))
  async create(
    @Body() createTemplateDto: CreateTemplateDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    const result = await this.templatesService.create(createTemplateDto, files);
    return new ResponseDto({
      data: result,
      message: 'Template created successfully',
      statusCode: 200,
    });
  }

  @Get()
  @Authorization({ optional: true })
  async findAll(@UserData({ optional: true }) userData?: AuthorizedMetadata) {
    const isAdmin = userData?.user?.role === 'admin';
    const result = await this.templatesService.findAll(isAdmin);
    return new ResponseDto({
      data: result,
      message: 'Templates fetched successfully',
      statusCode: 200,
    });
  }

  @Get(':id')
  @Authorization({ optional: true })
  async findOne(
    @Param('id') id: string,
    @UserData({ optional: true }) userData?: AuthorizedMetadata,
  ) {
    const isAdmin = userData?.user?.role === 'admin';
    const result = await this.templatesService.findOne(id, isAdmin);
    return new ResponseDto({
      data: result,
      message: 'Template fetched successfully',
      statusCode: 200,
    });
  }

  @Patch(':id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images'))
  async update(
    @Param('id') id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    const result = await this.templatesService.update(
      id,
      updateTemplateDto,
      files,
    );
    return new ResponseDto({
      data: result,
      message: 'Template updated successfully',
      statusCode: 200,
    });
  }

  @Delete(':id')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_DELETE])
  async remove(@Param('id') id: string) {
    const result = await this.templatesService.remove(id);
    return new ResponseDto({
      data: result,
      message: 'Template deleted successfully',
      statusCode: 200,
    });
  }

  @Post('admin/grant')
  @Authorization({ secured: true })
  @Permissons([Permission.PORTFOLIO_UPDATE])
  async grantTemplate(@Body() grantTemplateDto: GrantTemplateDto) {
    const result = await this.templatesService.grantTemplate(grantTemplateDto);
    return new ResponseDto({
      data: result,
      message: 'Template access granted successfully',
      statusCode: 200,
    });
  }

  @Get('me/owned')
  @Authorization({ secured: true })
  async getOwnedTemplates(@UserData() userData: AuthorizedMetadata) {
    const result = await this.templatesService.getOwnedTemplates(
      userData.userId ?? '',
    );
    return new ResponseDto({
      data: result,
      message: 'Owned templates fetched successfully',
      statusCode: 200,
    });
  }
}
