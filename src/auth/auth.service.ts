import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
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
import { resetEmail } from './reset-email';

// No 0/O or 1/I, which people mix up when typing a code from an email.
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_SECONDS = 15 * 60;
const MAX_TRIES = 5;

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

  async LogoutService(id: string, refreshToken?: string, sessionId?: string) {
    if (sessionId) await this.redisService.endSession(sessionId);
    if (refreshToken) {
      await this.keycloak.revokeUserSession(refreshToken).catch((error) => {
        this.logger.warn(`Keycloak logout failed: ${error.message}`);
      });
    }
    const findUser = await this.prisma.users.findFirst({ where: { id } });
    if (!findUser) throw new NotFoundException('Không tìm thấy tài khoản');
    await this.prisma.users.update({
      where: { id: findUser.id },
      data: { refresh_token: null },
    });
    return { message: 'logout success' };
  }

  async forgotPassword(email: string, language?: string) {
    const user = await this.prisma.users.findUnique({ where: { email } });
    const code = Array.from(
      { length: 8 },
      () => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
    ).join('');
    const { redis } = this.redisService;
    // Every answer is the same, or it would tell which emails have an account
    const saved = await redis.set(
      RedisKeys.ResetCode(user?.id ?? 'nobody'),
      code,
      'EX',
      CODE_SECONDS,
    );
    if (!saved) {
      throw new ServiceUnavailableException(
        'Chưa gửi được mã lúc này, bạn thử lại sau nhé',
      );
    }
    if (user) {
      await redis.set(RedisKeys.ResetTries(user.id), 0, 'EX', CODE_SECONDS);
      const { subject, html } = resetEmail(code, language);
      // Not awaited: the wait, or a failure, would also give the account away
      void this.mailService
        .sendMail(user.email, subject, html)
        .catch((error: Error) =>
          this.logger.error(`Reset email was not sent: ${error.message}`),
        );
    }
    return { message: 'Email sent successfully!' };
  }

  async resetPassword(reset: ResetPasswordDto) {
    const user = await this.prisma.users.findFirst({
      where: { email: reset.email },
      select: { id: true, user_id: true, username: true, email: true },
    });
    const code =
      user && (await this.redisService.redis.get(RedisKeys.ResetCode(user.id)));
    if (!user || !code) {
      throw new BadRequestException('Mã đã hết hạn, bạn lấy mã mới nhé');
    }
    // Count before comparing, so parallel guesses cannot slip past the limit.
    const tries = await this.redisService.redis.incr(
      RedisKeys.ResetTries(user.id),
    );
    if (tries > MAX_TRIES) {
      await this.redisService.redis.del(RedisKeys.ResetCode(user.id));
      throw new BadRequestException('Mã đã hết hạn, bạn lấy mã mới nhé');
    }
    if (code !== reset.resetToken.trim().toUpperCase()) {
      throw new BadRequestException('Mã chưa đúng, bạn xem lại email nhé');
    }

    // Login checks Keycloak, so the password has to change there too.
    if (this.isInKeycloak(user)) {
      await this.keycloak.setUserPassword(user.user_id, reset.newPassWord);
      await this.redisService.endAllSessions(user.user_id);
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
    await this.redisService.redis.del(RedisKeys.ResetCode(user.id));
    return res;
  }

  async assertEmailFree(email: string) {
    const exists = await this.prisma.users.findFirst({ where: { email } });
    if (exists) throw new ConflictException('Email này đang được sử dụng');
  }

  async Register(body: CreateRegisterDto) {
    await this.assertEmailFree(body.email);

    const keycloakId = await this.keycloak.createUser({
      email: body.email,
      firstName: body.username,
      // Keycloak refuses to log in accounts whose last name is empty.
      lastName: body.username,
      password: body.pass,
    });

    // Known fields only: a raw body could carry `permissions` or `role`.
    const data = await this.hash
      .hashPassword(body.pass)
      .then((pass) =>
        this.prisma.users.create({
          data: {
            username: body.username,
            email: body.email,
            major: body.major,
            user_id: keycloakId,
            pass,
            images_url: body.avatar_url,
            role: 'user',
          },
          select: this.userSafeSelect,
        }),
      )
      .catch(async (error) => {
        // Otherwise the email is stuck: taken in Keycloak, unknown here.
        await this.keycloak.deleteUser(keycloakId);
        throw error;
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
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    return user;
  }
}
