import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from '../prisma/prisma.service';
import { HashService } from '../hash/Hash.Service';
import { RedisService } from '../redis/redis.service';
import { KeyCloakHttpService } from '../auth/keycloak/keycloak-http.service';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasCode: HashService,
    private readonly redisService: RedisService,
    private readonly keycloak: KeyCloakHttpService,
  ) {}
  public readonly userSafeSelect = {
    id: true,
    username: true,
    email: true,
    images_url: true,
    role: true,
    major: true,
    created_at: true,
  };
  async create(createUserDto: CreateUserDto) {
    if (
      await this.prisma.users.findFirst({
        where: { email: createUserDto.email },
      })
    ) {
      throw new ConflictException('Email này đang được sử dụng');
    }
    // Login checks Keycloak, so an account that only exists here can never log in.
    const keycloakId = await this.keycloak.createUser({
      email: createUserDto.email,
      firstName: createUserDto.username,
      lastName: createUserDto.username,
      password: createUserDto.password,
    });
    const res = await this.hasCode
      .hashPassword(createUserDto.password)
      .then((pass) =>
        this.prisma.users.create({
          data: {
            user_id: keycloakId,
            email: createUserDto.email,
            images_url: createUserDto.avartar_url || null,
            pass,
            role: createUserDto.role,
            major: createUserDto.major,
            username: createUserDto.username,
          },
          select: this.userSafeSelect,
        }),
      )
      .catch(async (error) => {
        await this.keycloak.deleteUser(keycloakId);
        throw error;
      });

    await this.redisService.redis.set(
      RedisKeys.UserProfile(res.email),
      JSON.stringify(res),
      'EX',
      3600,
    );

    await this.redisService.redis.del(RedisKeys.AllUser);
    return res;
  }

  async findAll() {
    const cacheKey = RedisKeys.AllUser;
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const userList = await this.prisma.users.findMany({
        select: { ...this.userSafeSelect, pro_until: true },
      });
      if (!userList) throw new NotFoundException('Yea, Not have user yet');
      return userList;
    });
  }

  async findOne(email: string) {
    const cacheKey = RedisKeys.UserProfile(email);
    return this.redisService.getOrSet(cacheKey, 3000, async () => {
      const user = await this.prisma.users.findUnique({
        where: { email },
        select: this.userSafeSelect,
      });

      if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
      return user;
    });
  }

  async updateUser(id: string, updateUserDto: UpdateUserDto) {
    // Copy known fields only: the raw body may also carry columns such as
    // `permissions`, `role` or `user_id` that users must not set themselves.
    const data: Prisma.usersUpdateInput = {
      username: updateUserDto.username,
      major: updateUserDto.major,
      images_url: updateUserDto.avartar_url || undefined,
    };
    if (updateUserDto.password) {
      const { user_id } = await this.prisma.users.findUniqueOrThrow({
        where: { id },
        select: { user_id: true },
      });
      // Login checks Keycloak, so the password has to change there too.
      await this.keycloak.setUserPassword(user_id, updateUserDto.password);
      await this.redisService.endAllSessions(user_id);
      data.pass = await this.hasCode.hashPassword(updateUserDto.password);
    }
    const res = await this.prisma.users.update({
      where: { id },
      data,
      select: this.userSafeSelect,
    });

    await this.redisService.redis.del(RedisKeys.UserProfile(res.email));
    await this.redisService.redis.del(RedisKeys.PortfolioDetail(id));
    await this.redisService.redis.del(RedisKeys.AllUser);
    return res;
  }

  async updateMyAccount(id: string, dto: UpdateMeDto) {
    if (dto.password) await this.checkPassword(id, dto.current_password);
    return this.updateUser(id, dto);
  }

  /** A browser left signed in is not enough to take over the account. */
  private async checkPassword(id: string, password?: string) {
    const { email } = await this.prisma.users.findUniqueOrThrow({
      where: { id },
      select: { email: true },
    });
    try {
      if (!password) throw new UnauthorizedException();
      await this.keycloak.exchangeUserToken({ username: email, password });
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) throw error;
      // 400, because a 401 makes the website renew the session instead
      throw new BadRequestException('Mật khẩu hiện tại chưa đúng');
    }
  }
}
