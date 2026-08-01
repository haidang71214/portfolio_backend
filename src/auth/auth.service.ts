import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { v4 as uuidv4 } from 'uuid';
import { CreateRegisterDto } from './dto/RegisterDto';
import { HashService } from '../hash/Hash.Service';
import { ResetPasswordDto } from './dto/ResetPassDto';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';
import { KeyCloakHttpService } from './keycloak/keycloak-http.service';
import { LoginDto } from './dto/LoginDto';

@Injectable()
export class AuthService {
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
    pass: true,
  };

  async login(data: LoginDto) {
    const response = await this.keycloak.exchangeUserToken(data);
    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
    };
  }

  async LogoutService(id: string) {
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

    const resetKey = uuidv4().slice(0, 7);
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
      select: { email: true, resetToken: true, id: true },
    });
    if (!user) throw new NotFoundException('Không tìm thấy user');
    if (user.email !== reset.email || user.resetToken !== reset.resetToken) {
      throw new BadRequestException('Sai resetToken');
    }

    const hashed = await this.hash.hashPassword(reset.newPassWord);
    const res = await this.prisma.users.update({
      where: { id: user.id },
      data: { pass: hashed },
    });

    await this.redisService.redis.del(RedisKeys.UserProfile(res.email));
    const results = { ...res };
    delete (results as Record<string, unknown>)['pass'];
    return { data: results };
  }

  async Register(body: CreateRegisterDto) {
    const exists = await this.prisma.users.findFirst({
      where: { email: body.email },
    });
    if (exists) throw new ConflictException('Email này đang được sử dụng');

    const keycloakId = await this.keycloak.createUser({
      email: body.email,
      firstName: body.username,
      lastName: '',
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
    const result = { ...user };
    delete (result as Record<string, unknown>)['pass'];
    return result;
  }
}
