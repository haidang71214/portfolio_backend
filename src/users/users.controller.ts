import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  HttpCode,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { AuthService } from '../auth/auth.service';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { UpdateUserDto } from './dto/update-user.dto';
import { ApiConsumes } from '@nestjs/swagger';
import { CloudUploadService } from '../shared/cloudinary.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { Permission } from '@prisma/client';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly cloudynaryService: CloudUploadService,
  ) {}
  @Post()
  @Authorization({ secured: true })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('images'))
  @Permissons([Permission.USER_CREATE])
  async create(
    @Body() createUserDto: CreateUserDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'images',
      );
      createUserDto.avartar_url = (await res_images).secure_url;
    }
    const result = await this.usersService.create(createUserDto);
    return new ResponseDto({
      data: result,
      message: 'Account created successfully',
      statusCode: 200,
    });
  }
  @Authorization({ secured: true })
  @Permissons([Permission.USER_READ])
  @Get()
  @HttpCode(200)
  async findAll() {
    const result = await this.usersService.findAll();
    return new ResponseDto({
      data: result,
      message: 'Users fetched successfully',
      statusCode: 200,
    });
  }
  @Authorization({ secured: true })
  @Permissons([Permission.USER_READ])
  @Get(':email')
  @HttpCode(200)
  async findOne(@Param('email') id: string) {
    const result = await this.usersService.findOne(id);
    return new ResponseDto({
      data: result,
      message: 'User info fetched successfully',
      statusCode: 200,
    });
  }

  @Authorization({ secured: true })
  @HttpCode(200)
  @Patch('me')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('images'))
  async updateMe(
    @Body() body: UpdateUserDto,
    @UserData() userData: AuthorizedMetadata,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'images',
      );
      body.avartar_url = res_images.secure_url;
    }
    const result = await this.usersService.updateMyAccount(
      userData.userId ?? '',
      body,
    );
    return new ResponseDto({
      data: result,
      message: 'My account updated successfully',
      statusCode: 200,
    });
  }

  @Authorization({ secured: true })
  @Permissons([Permission.USER_UPDATE])
  @Patch(':id')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('images'))
  @HttpCode(200)
  async updateUser(
    @Param('id') id: string,
    @Body() body: UpdateUserDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'images',
      );
      body.avartar_url = (await res_images).secure_url;
    }
    const result = await this.usersService.updateUser(id, body);
    return new ResponseDto({
      data: result,
      message: 'User info updated successfully',
      statusCode: 200,
    });
  }
}
