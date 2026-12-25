import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { CONFIGURATION } from '../configurations';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  public readonly redis: Redis;
  private isDown = false;
  private pendingRequests = new Map<string, Promise<any>>();

  constructor() {
    const { HOST, PORT, PASSWORD } = CONFIGURATION.REDIS_SERV;
    this.redis = new Redis({
      host: HOST,
      port: PORT,
      password: PASSWORD,
      maxRetriesPerRequest: null,
    });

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
