import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { AuthService } from './auth.service';

const KEYCLOAK_ID = '6f1c1a52-9d5b-4c0e-8f43-0d6f3b1c2a77';
const OLD_ID = '0b9f7a0e-3a1d-4f7c-9a55-3f2f1f0d9c11';
const login = { username: 'old@x.io', password: 'secret1' };

describe('AuthService with accounts made before Keycloak', () => {
  const old = {
    id: OLD_ID,
    user_id: '',
    email: 'old@x.io',
    username: 'Old',
    pass: 'hash of secret1',
  };
  const tokens = {
    access_token: jwt.sign({ sub: KEYCLOAK_ID }, 'test'),
    refresh_token: 'refresh',
  };
  const users = {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
  };
  const keycloak = {
    exchangeUserToken: jest.fn(),
    createUser: jest.fn(),
    setUserPassword: jest.fn(),
    deleteUser: jest.fn(),
  };
  const mail = { sendMail: jest.fn() };
  const endAllSessions = jest.fn();
  const redis = {
    get: jest.fn(),
    set: jest.fn(),
    incr: jest.fn(),
    del: jest.fn(),
  };
  const service = new AuthService(
    { users } as any,
    mail as any,
    {
      comparePassword: (password: string, hash: string) =>
        Promise.resolve(hash === `hash of ${password}`),
      hashPassword: (password: string) =>
        Promise.resolve(`hash of ${password}`),
    } as any,
    { redis, endAllSessions } as any,
    keycloak as any,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    users.findUnique.mockResolvedValue(old);
    users.findFirst.mockResolvedValue(old);
    users.update.mockResolvedValue(old);
    redis.get.mockResolvedValue('K7M2PQ9X');
    redis.incr.mockResolvedValue(1);
    keycloak.createUser.mockResolvedValue(KEYCLOAK_ID);
    keycloak.exchangeUserToken
      .mockRejectedValueOnce(new UnauthorizedException())
      .mockResolvedValue(tokens);
  });

  it('adds the account to Keycloak on its first login', async () => {
    await expect(service.login(login)).resolves.toMatchObject({
      refreshToken: 'refresh',
    });
    expect(users.update).toHaveBeenCalledWith({
      where: { id: OLD_ID },
      data: { user_id: KEYCLOAK_ID },
    });
  });

  it('refuses a wrong password', async () => {
    await expect(
      service.login({ ...login, password: 'guess' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('does not bring back an account that was in Keycloak', async () => {
    users.findUnique.mockResolvedValue({ ...old, user_id: KEYCLOAK_ID });
    await expect(service.login(login)).rejects.toThrow(UnauthorizedException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('keeps the Keycloak password when Keycloak knows the email', async () => {
    keycloak.createUser.mockRejectedValue(new ConflictException());
    await expect(service.login(login)).rejects.toThrow(UnauthorizedException);
    expect(users.update).not.toHaveBeenCalled();
  });

  it('adds the account to Keycloak when the password is reset', async () => {
    await service.resetPassword({
      email: old.email,
      resetToken: ' k7m2pq9x ',
      newPassWord: 'secret2',
    });
    expect(keycloak.setUserPassword).not.toHaveBeenCalled();
    expect(keycloak.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: old.email, password: 'secret2' }),
    );
  });
  const reset = (resetToken: string) =>
    service.resetPassword({
      email: old.email,
      resetToken,
      newPassWord: 'secret2',
    });

  it('refuses a wrong reset code', async () => {
    await expect(reset('AAAAAAAA')).rejects.toThrow('Mã chưa đúng');
    expect(users.update).not.toHaveBeenCalled();
  });

  it('drops the reset code after five wrong tries', async () => {
    redis.incr.mockResolvedValue(6);
    await expect(reset('K7M2PQ9X')).rejects.toThrow('hết hạn');
    expect(redis.del).toHaveBeenCalledWith(`user:reset_code:${OLD_ID}`);
    expect(users.update).not.toHaveBeenCalled();
  });

  it('refuses an expired reset code', async () => {
    redis.get.mockResolvedValue(null);
    await expect(reset('K7M2PQ9X')).rejects.toThrow('hết hạn');
  });

  const newcomer = {
    username: 'New',
    email: 'new@x.io',
    pass: 'secret1',
    major: 'it',
    role: 'admin',
    permissions: ['USER_UPDATE'],
  } as any;

  it('ignores a role or permissions sent while registering', async () => {
    users.findFirst.mockResolvedValue(null);
    users.create.mockResolvedValue({ email: newcomer.email });
    await service.Register(newcomer);
    const { data } = users.create.mock.calls[0][0];
    expect(data.role).toBe('user');
    expect(data).not.toHaveProperty('permissions');
  });

  it('frees the email again when saving the account fails', async () => {
    users.findFirst.mockResolvedValue(null);
    users.create.mockRejectedValue(new Error('db down'));
    await expect(service.Register(newcomer)).rejects.toThrow('db down');
    expect(keycloak.deleteUser).toHaveBeenCalledWith(KEYCLOAK_ID);
  });

  it('answers the same whether or not an email has an account', async () => {
    redis.set.mockResolvedValue('OK');
    mail.sendMail.mockRejectedValue(new Error('mail server is down'));
    const known = await service.forgotPassword(old.email);
    expect(mail.sendMail).toHaveBeenCalledTimes(1);

    users.findUnique.mockResolvedValue(null);
    expect(await service.forgotPassword('nobody@x.io')).toEqual(known);
    expect(mail.sendMail).toHaveBeenCalledTimes(1);
  });
});
