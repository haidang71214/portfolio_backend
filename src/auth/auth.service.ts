import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { isUUID } from 'class-validator';
import * as jwt from 'jsonwebtoken';
import { CreateRegisterDto } from './dto/RegisterDto';
import { HashService } from '../hash/Hash.Service';
import { ResetPasswordDto } from './dto/ResetPassDto';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';
import { KeyCloakHttpService } from './keycloak/keycloak-http.service';
import { LoginDto } from './dto/LoginDto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: EmailService,
    private readonly hash: HashService,
    private readonly redisService: RedisService,
    private readonly keycloak: KeyCloakHttpService,
  ) {}

  private readonly userSafeSelect = {
    id: true,
    username: true,
    email: true,
    images_url: true,
    role: true,
    major: true,
    created_at: true,
  };

  async login(data: LoginDto) {
    const response = await this.keycloak
      .exchangeUserToken(data)
      .catch(async (error) => {
        if (!(error instanceof UnauthorizedException)) throw error;
        if (!(await this.moveOldAccount(data))) throw error;
        return this.keycloak.exchangeUserToken(data);
      });
    // The token comes straight from Keycloak, so it only needs decoding here.
    const payload = jwt.decode(response.access_token) as jwt.JwtPayload;
    const user = await this.prisma.users.findFirst({
      where: { user_id: payload.sub },
      select: this.userSafeSelect,
    });
    if (!user) {
      throw new UnauthorizedException('Tài khoản chưa có trong hệ thống');
    }
    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      user,
    };
  }

  // Accounts made before Keycloak hold their own id, or nothing, in user_id.
  private isInKeycloak(user: { id: string; user_id: string }) {
    return isUUID(user.user_id) && user.user_id !== user.id;
  }

  // Adds an account made before Keycloak to it, once its old password matches.
  private async moveOldAccount({ username, password }: LoginDto) {
    const user = await this.prisma.users.findUnique({
      where: { email: username },
    });
    if (!user || this.isInKeycloak(user)) return false;
    if (!(await this.hash.comparePassword(password, user.pass))) return false;
    try {
      await this.addToKeycloak(user, password);
    } catch (error) {
      // Keycloak already knows this email, so its own password is the right one.
      if (error instanceof ConflictException) return false;
      throw error;
    }
    return true;
  }

  private async addToKeycloak(
    user: { id: string; email: string; username: string },
    password: string,
  ) {
    const user_id = await this.keycloak.createUser({
      email: user.email,
      firstName: user.username,
      lastName: user.username,
      password,
    });
    await this.prisma.users.update({
      where: { id: user.id },
      data: { user_id },
    });
  }

  async extendToken(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('Không có refresh token');
    }
    const response = await this.keycloak.refreshUserToken(refreshToken);
    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
    };
  }

  async LogoutService(id: string, refreshToken?: string) {
    if (refreshToken) {
      await this.keycloak.revokeUserSession(refreshToken).catch((error) => {
        this.logger.warn(`Keycloak logout failed: ${error.message}`);
      });
    }
    const findUser = await this.prisma.users.findFirst({ where: { id } });
    if (!findUser) throw new NotFoundException('User not found');
    await this.prisma.users.update({
      where: { id: findUser.id },
      data: { refresh_token: null },
    });
    return { message: 'logout success' };
  }

  async forgotPassword(email: string) {
    const findUser = await this.prisma.users.findUnique({ where: { email } });
    if (!findUser) throw new BadRequestException('Không tìm thấy user');

    const resetKey = randomUUID().slice(0, 7);
    const updated = await this.prisma.users.update({
      where: { id: findUser.id },
      data: { resetToken: resetKey },
    });

    await this.mailService.sendMail(
      updated.email,
      'Đây là mã reset:',
      updated.resetToken ?? '',
    );
    return { message: 'Email sent successfully!' };
  }

  async resetPassword(reset: ResetPasswordDto) {
    const user = await this.prisma.users.findFirst({
      where: { email: reset.email },
      select: {
        id: true,
        user_id: true,
        username: true,
        email: true,
        resetToken: true,
      },
    });
    if (!user) throw new NotFoundException('Không tìm thấy user');
    if (user.email !== reset.email || user.resetToken !== reset.resetToken) {
      throw new BadRequestException('Sai resetToken');
    }

    // Login checks Keycloak, so the password has to change there too.
    if (this.isInKeycloak(user)) {
      await this.keycloak.setUserPassword(user.user_id, reset.newPassWord);
    } else {
      await this.addToKeycloak(user, reset.newPassWord);
    }
    const hashed = await this.hash.hashPassword(reset.newPassWord);
    const res = await this.prisma.users.update({
      where: { id: user.id },
      data: { pass: hashed, resetToken: null },
      select: this.userSafeSelect,
    });

    await this.redisService.redis.del(RedisKeys.UserProfile(res.email));
    return res;
  }

  async Register(body: CreateRegisterDto) {
    const exists = await this.prisma.users.findFirst({
      where: { email: body.email },
    });
    if (exists) throw new ConflictException('Email này đang được sử dụng');

    const keycloakId = await this.keycloak.createUser({
      email: body.email,
      firstName: body.username,
      // Keycloak refuses to log in accounts whose last name is empty.
      lastName: body.username,
      password: body.pass,
    });

    const { avatar_url, ...userData } = body;
    const hashedPass = await this.hash.hashPassword(body.pass);
    const data = await this.prisma.users.create({
      data: {
        ...userData,
        user_id: keycloakId,
        pass: hashedPass,
        images_url: avatar_url,
        role: 'user',
      },
      select: this.userSafeSelect,
    });

    await this.redisService.redis.set(
      RedisKeys.UserProfile(data.email),
      JSON.stringify(data),
      'EX',
      3600,
    );
    await this.redisService.redis.del(RedisKeys.AllUser);

    return data;
  }

  async getMe(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: this.userSafeSelect,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
