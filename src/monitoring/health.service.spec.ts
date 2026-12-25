import { HealthService } from './health.service';

describe('HealthService', () => {
  const prisma = { $queryRaw: jest.fn() };
  const redis = { status: 'ready', ping: jest.fn() };
  let service: HealthService;

  beforeEach(() => {
    prisma.$queryRaw.mockReset().mockResolvedValue([]);
    redis.ping.mockReset().mockResolvedValue('PONG');
    redis.status = 'ready';
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}'));
    service = new HealthService(prisma as any, { redis } as any);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('is ok when every service answers', async () => {
    expect(await service.check()).toEqual({
      status: 'ok',
      checks: { database: 'up', redis: 'up', keycloak: 'up' },
    });
  });

  it('names the service that fails, without its error text', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('password for root'));
    const report = await service.check();
    expect(report).toEqual({
      status: 'error',
      checks: { database: 'down', redis: 'up', keycloak: 'up' },
    });
  });

  it('does not queue a ping while Redis is disconnected', async () => {
    redis.status = 'reconnecting';
    expect((await service.check()).checks.redis).toBe('down');
    expect(redis.ping).not.toHaveBeenCalled();
  });

  it('gives up on a service that never answers', async () => {
    jest.useFakeTimers();
    prisma.$queryRaw.mockReturnValue(new Promise(() => undefined));
    const pending = service.check();
    await jest.advanceTimersByTimeAsync(2000);
    expect((await pending).checks.database).toBe('down');
  });

  it('shares one round of checks between calls close together', async () => {
    await Promise.all([service.check(), service.check()]);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
