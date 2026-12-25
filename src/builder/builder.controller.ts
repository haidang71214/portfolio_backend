import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Authorization, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { BuilderService } from './builder.service';
import {
  PageSettingsDto,
  PublishDto,
  SaveComponentDto,
  SaveDraftDto,
} from './dto/builder.dto';
import { MAX_IMAGE_BYTES } from './image-file';

const imageUpload = () =>
  FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } });

const ok = <T>(data: T, message: string) =>
  new ResponseDto({ data, message, statusCode: 200 });

@ApiTags('builder')
@Controller('builder')
export class BuilderController {
  constructor(private readonly builderService: BuilderService) {}

  // The website server opens this for every visitor from a single address
  @Get('p/:slug')
  @SkipThrottle()
  async getPublicPage(@Param('slug') slug: string) {
    return ok(await this.builderService.getPublicPage(slug), 'Page fetched');
  }

  @Get('page')
  @Authorization({ secured: true })
  async getMyPage(@UserData() user: AuthorizedMetadata) {
    return ok(
      await this.builderService.getMyPage(user.userId ?? ''),
      'Page fetched',
    );
  }

  @Get('data')
  @Authorization({ secured: true })
  async getMyData(@UserData() user: AuthorizedMetadata) {
    return ok(
      await this.builderService.getPortfolioData(user.userId ?? ''),
      'Portfolio data fetched',
    );
  }

  @Put('page')
  @Authorization({ secured: true })
  async saveDraft(
    @UserData() user: AuthorizedMetadata,
    @Body() dto: SaveDraftDto,
  ) {
    return ok(
      await this.builderService.saveDraft(
        user.userId ?? '',
        dto.doc,
        dto.version,
      ),
      'Draft saved',
    );
  }

  @Post('page/publish')
  @Authorization({ secured: true })
  @HttpCode(200)
  async publish(@UserData() user: AuthorizedMetadata, @Body() dto: PublishDto) {
    return ok(
      await this.builderService.publish(user.userId ?? '', dto.version),
      'Page published',
    );
  }

  @Patch('page/settings')
  @Authorization({ secured: true })
  async updateSettings(
    @UserData() user: AuthorizedMetadata,
    @Body() dto: PageSettingsDto,
  ) {
    return ok(
      await this.builderService.updateSettings(user.userId ?? '', dto),
      'Page settings saved',
    );
  }

  @Post('images')
  @Authorization({ secured: true })
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(imageUpload())
  async uploadImage(@UploadedFile() file?: Express.Multer.File) {
    return ok(await this.builderService.uploadImage(file), 'Image uploaded');
  }

  @Get('components')
  @Authorization({ secured: true })
  async listComponents(@UserData() user: AuthorizedMetadata) {
    return ok(
      await this.builderService.listComponents(user.userId ?? ''),
      'Components fetched',
    );
  }

  @Post('components')
  @Authorization({ secured: true })
  @HttpCode(200)
  async createDesign(
    @UserData() user: AuthorizedMetadata,
    @Body() dto: SaveComponentDto,
  ) {
    return ok(
      await this.builderService.createDesign(user.userId ?? '', dto),
      'Component created',
    );
  }

  @Post('components/upload')
  @Authorization({ secured: true })
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(imageUpload())
  async createUpload(
    @UserData() user: AuthorizedMetadata,
    @Body('name') name?: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return ok(
      await this.builderService.createUpload(
        user.userId ?? '',
        typeof name === 'string' ? name : '',
        file,
      ),
      'Component uploaded',
    );
  }

  @Patch('components/:id')
  @Authorization({ secured: true })
  async updateComponent(
    @UserData() user: AuthorizedMetadata,
    @Param('id') id: string,
    @Body() dto: SaveComponentDto,
  ) {
    return ok(
      await this.builderService.updateComponent(user.userId ?? '', id, dto),
      'Component saved',
    );
  }

  @Delete('components/:id')
  @Authorization({ secured: true })
  async deleteComponent(
    @UserData() user: AuthorizedMetadata,
    @Param('id') id: string,
  ) {
    return ok(
      await this.builderService.deleteComponent(user.userId ?? '', id),
      'Component deleted',
    );
  }
}
