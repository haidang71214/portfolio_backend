import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const prisma = {
    users: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ email: 'b@x.io' }),
      update: jest.fn().mockResolvedValue({ email: 'a@x.io' }),
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ user_id: 'kc-1', email: 'a@x.io' }),
    },
  };
  const keycloak = {
    setUserPassword: jest.fn(),
    exchangeUserToken: jest.fn(),
    createUser: jest.fn().mockResolvedValue('kc-9'),
  };
  const service = new UsersService(
    prisma as any,
    { hashPassword: () => Promise.resolve('hashed') } as any,
    {
      redis: { del: jest.fn(), set: jest.fn() },
      endAllSessions: jest.fn(),
    } as any,
    keycloak as any,
  );

  beforeEach(() => jest.clearAllMocks());

  it('ignores columns that users must not set themselves', async () => {
    await service.updateMyAccount('u1', {
      username: 'dang',
      permissions: ['USER_UPDATE'],
      role: 'admin',
      user_id: 'kc-2',
    } as any);

    const { data } = prisma.users.update.mock.calls[0][0];
    expect(data.username).toBe('dang');
    expect(data).not.toHaveProperty('permissions');
    expect(data).not.toHaveProperty('role');
    expect(data).not.toHaveProperty('user_id');
  });

  it('changes the password in Keycloak as well', async () => {
    await service.updateMyAccount('u1', {
      password: 'secret2',
      current_password: 'secret1',
    });

    expect(keycloak.setUserPassword).toHaveBeenCalledWith('kc-1', 'secret2');
    expect(prisma.users.update.mock.calls[0][0].data.pass).toBe('hashed');
  });

  it.each([undefined, 'guess'])(
    'refuses a new password when the current one is %s',
    async (current_password) => {
      keycloak.exchangeUserToken.mockRejectedValueOnce(
        new UnauthorizedException(),
      );
      await expect(
        service.updateMyAccount('u1', {
          password: 'secret2',
          current_password,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(keycloak.setUserPassword).not.toHaveBeenCalled();
      expect(prisma.users.update).not.toHaveBeenCalled();
      keycloak.exchangeUserToken.mockReset();
    },
  );

  it('creates the login in Keycloak for accounts made by an admin', async () => {
    await service.create({
      email: 'b@x.io',
      username: 'binh',
      password: 'secret1',
      role: 'user',
      major: 'it',
      user_id: 'someone-else',
    } as any);

    expect(keycloak.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'b@x.io', password: 'secret1' }),
    );
    expect(prisma.users.create.mock.calls[0][0].data.user_id).toBe('kc-9');
  });
});
