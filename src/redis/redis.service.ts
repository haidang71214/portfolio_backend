import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { CONFIGURATION } from '../configurations';
import { RedisKeys } from '../../libs/utils/src/lib/redis-key.until';

// Longer than any access token lives
const ENDED_SECONDS = 24 * 60 * 60;
const CLOCK_SLACK_SECONDS = 5;

/** While Redis is down, reads find nothing and writes are skipped. */
function lenient(client: Redis): Redis {
  for (const name of ['get', 'set', 'del', 'incr'] as const) {
    const run = (client[name] as (...args: unknown[]) => Promise<unknown>).bind(
      client,
    );
    Object.assign(client, {
      [name]: (...args: unknown[]) => run(...args).catch(() => null),
    });
  }
  return client;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  public readonly redis: Redis;
  private isDown = false;
  private pendingRequests = new Map<string, Promise<any>>();

  constructor() {
    const { HOST, PORT, PASSWORD } = CONFIGURATION.REDIS_SERV;
    const client = new Redis({
      host: HOST,
      port: PORT,
      password: PASSWORD,
      // Redis is only a cache: fail at once instead of making visitors wait
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });

    this.redis = lenient(client);
    // ioredis reports every retry, so only the changes are worth a line
    this.redis.on('error', (error: NodeJS.ErrnoException) => {
      if (this.isDown) return;
      this.isDown = true;
      this.logger.error(`Redis is unreachable: ${error.code ?? error.name}`);
    });
    this.redis.on('ready', () => {
      if (this.isDown) this.logger.log('Redis is back');
      this.isDown = false;
    });
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  /** Access tokens outlive a logout by minutes, so the guard asks for this. */
  async endSession(sessionId: string) {
    await this.redis.set(
      RedisKeys.EndedSession(sessionId),
      '1',
      'EX',
      ENDED_SECONDS,
    );
  }

  /** Refuses every access token this person was given before now. */
  async endAllSessions(keycloakId: string) {
    // Keycloak may run on another machine whose clock is slightly behind
    const from = Math.floor(Date.now() / 1000) - CLOCK_SLACK_SECONDS;
    await this.redis.set(
      RedisKeys.TokensFrom(keycloakId),
      String(from),
      'EX',
      ENDED_SECONDS,
    );
  }

  async getOrSet<T>(
    key: string,
    ttl: number,
    fetchFunction: () => Promise<T>,
  ): Promise<T> {
    const cachedData = await this.redis.get(key);
    if (cachedData) {
      return JSON.parse(cachedData) as T;
    }
    if (this.pendingRequests.has(key)) {
      return this.pendingRequests.get(key);
    }

    const promise = (async () => {
      try {
        const data = await fetchFunction();

        if (data !== null && data !== undefined) {
          await this.redis.set(key, JSON.stringify(data), 'EX', ttl);
        }

        return data;
      } finally {
        this.pendingRequests.delete(key);
      }
    })();

    this.pendingRequests.set(key, promise);
    return promise;
  }
}
