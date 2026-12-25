import { Injectable } from '@nestjs/common';
import { CONFIGURATION } from '../configurations';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export type CheckState = 'up' | 'down';

export interface HealthReport {
  status: 'ok' | 'error';
  checks: { database: CheckState; redis: CheckState; keycloak: CheckState };
}

const CHECK_TIMEOUT_MS = 2000;
// The endpoint is public, so repeated calls share one round of checks
const REUSE_MS = 2000;

@Injectable()
export class HealthService {
  private latest?: { at: number; report: Promise<HealthReport> };

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  check(): Promise<HealthReport> {
    if (!this.latest || Date.now() - this.latest.at > REUSE_MS) {
      this.latest = { at: Date.now(), report: this.runChecks() };
    }
    return this.latest.report;
  }

  private async runChecks(): Promise<HealthReport> {
    const [database, redis, keycloak] = await Promise.all([
      this.probe(() => this.prisma.$queryRaw`SELECT 1`),
      this.probe(() => this.pingRedis()),
      this.probe(() => this.pingKeycloak()),
    ]);
    const checks = { database, redis, keycloak };
    const healthy = Object.values(checks).every((state) => state === 'up');
    return { status: healthy ? 'ok' : 'error', checks };
  }

  private async probe(run: () => Promise<unknown>): Promise<CheckState> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Health check timed out')),
        CHECK_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([run(), timeout]);
      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }

  private async pingRedis() {
    const { redis } = this.redisService;
    // While disconnected, ioredis queues commands instead of failing them
    if (redis.status !== 'ready') throw new Error('Redis is not connected');
    await redis.ping();
  }

  private async pingKeycloak() {
    const { KEYCLOAK_HOST, KEYCLOAK_PORT, KEYCLOAK_REALM } =
      CONFIGURATION.KEYCLOAK_CONFIG;
    const host = KEYCLOAK_HOST?.startsWith('http')
      ? KEYCLOAK_HOST
      : `http://${KEYCLOAK_HOST}`;
    const response = await fetch(
      `${host}:${KEYCLOAK_PORT}/realms/${KEYCLOAK_REALM}`,
      { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) },
    );
    await response.body?.cancel();
    if (!response.ok) throw new Error(`Keycloak answered ${response.status}`);
  }
}
