import { UnauthorizedException } from '@nestjs/common';
import { UserGuard } from '../../libs/guard/src/lib/user.guard';

// A token the guard has already checked is remembered for a minute, and it must
// still stop working as soon as its owner logs out or changes the password.
jest.mock('jwks-rsa', () => ({}));

describe('Phiên đã kết thúc', () => {
  const payload = { sub: 'kc-1', sid: 'phien-1', iat: 1000 };

  async function enter(saved: Record<string, string>) {
    const redis = {
      get: (key: string) =>
        Promise.resolve(
          key.startsWith('user-token:')
            ? JSON.stringify({ metadata: { userId: 'u1', jwt: payload } })
            : (saved[key] ?? null),
        ),
    };
    const guard = new UserGuard(
      { get: () => ({ secured: true }) } as any,
      redis as any,
      {} as any,
    );
    const request = { headers: { authorization: 'Bearer abc' } };
    return guard.canActivate({
      getHandler: () => null,
      switchToHttp: () => ({ getRequest: () => request }),
    } as any);
  }

  it('cho vào khi phiên còn', async () => {
    await expect(enter({})).resolves.toBe(true);
  });

  it('từ chối sau khi đăng xuất, máy khác vẫn dùng được', async () => {
    await expect(enter({ 'user:ended_session:phien-1': '1' })).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(enter({ 'user:ended_session:phien-2': '1' })).resolves.toBe(
      true,
    );
  });

  it('từ chối token cấp trước lúc đổi mật khẩu, nhận token mới', async () => {
    await expect(enter({ 'user:tokens_from:kc-1': '1001' })).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(enter({ 'user:tokens_from:kc-1': '1000' })).resolves.toBe(
      true,
    );
  });
});
