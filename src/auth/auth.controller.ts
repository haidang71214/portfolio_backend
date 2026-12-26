import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  HttpCode,
  Req,
  Res,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Express } from 'express';
import { Request, Response } from 'express';
import { CreateRegisterDto } from './dto/RegisterDto';
import { ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Authorization, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { ImageFile } from '../shared/image-upload';
import { CloudUploadService } from '../shared/cloudinary.service';
import { ForgotPasswordDto } from './dto/ForgotPassDto';
import { ResetPasswordDto } from './dto/ResetPassDto';
import { LoginDto } from './dto/LoginDto';

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// Browsers name the page they are on, so a site on https needs no extra setting
const cookieRules = (req: Request) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: req.secure || !!req.headers.origin?.startsWith('https://'),
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cloudynaryService: CloudUploadService,
  ) {}

  private setRefreshCookie(req: Request, res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...cookieRules(req),
      maxAge: REFRESH_COOKIE_MAX_AGE,
    });
  }

  @Post('login')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  async Login(
    @Req() req: Request,
    @Res() res: Response,
    @Body() body: LoginDto,
  ) {
    // The refresh token stays in the cookie, out of reach of page scripts
    const { refreshToken, ...response } = await this.authService.login(body);
    this.setRefreshCookie(req, res, refreshToken);

    return res.status(200).json(
      new ResponseDto({
        data: response,
        message: 'Logged in successfully',
        statusCode: 200,
      }),
    );
  }
  @Post('extend-token')
  @HttpCode(200)
  async extendToken(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.extendToken(
      req.cookies?.[REFRESH_COOKIE],
    );
    this.setRefreshCookie(req, res, refreshToken);
    return new ResponseDto({
      data: { accessToken },
      message: 'Token refreshed successfully',
      statusCode: 200,
    });
  }

  @Post('register')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(ImageFile('images'))
  async register(
    @Body() body: CreateRegisterDto,
    @Res() res: Response,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (file) {
      await this.authService.assertEmailFree(body.email);
      const res_images = await this.cloudynaryService.uploadImage(
        file,
        'images',
      );
      body.avatar_url = (await res_images).secure_url;
    }
    const result = await this.authService.Register(body);
    return res.status(200).json(
      new ResponseDto({
        data: result,
        message: 'Account registered successfully',
        statusCode: 200,
      }),
    );
  }
  @Post('forgotPass')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(200)
  async forgotPassword(
    @Body() body: ForgotPasswordDto,
    @Headers('accept-language') language?: string,
  ) {
    const result = await this.authService.forgotPassword(body.email, language);
    return new ResponseDto({
      data: result,
      message: 'Password reset code sent successfully',
      statusCode: 200,
    });
  }
  @Post('reset-pass')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  async resetPassWord(@Body() resetPasswordDto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(resetPasswordDto);
    return new ResponseDto({
      data: result,
      message: 'Password reset successfully',
      statusCode: 200,
    });
  }
  @Authorization({ secured: true })
  @Post('logout')
  @HttpCode(200)
  async logout(
    @UserData() userData: AuthorizedMetadata,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.LogoutService(
      userData.userId ?? '',
      req.cookies?.[REFRESH_COOKIE],
      userData.jwt?.sid,
    );
    res.clearCookie(REFRESH_COOKIE, cookieRules(req));
    return new ResponseDto({
      data: result,
      message: 'Logged out successfully',
      statusCode: 200,
    });
  }

  @Authorization({ secured: true })
  @Get('me')
  @HttpCode(200)
  async getMe(@UserData() userData: AuthorizedMetadata) {
    const user = await this.authService.getMe(userData.userId ?? '');
    return new ResponseDto({
      data: user,
      statusCode: 200,
    });
  }
}
