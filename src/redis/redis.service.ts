import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { CONFIGURATION } from '../configurations';

@Injectable()
export class RedisService implements OnModuleDestroy {
  public readonly redis: Redis;
  private pendingRequests = new Map<string, Promise<any>>();

  constructor() {
    const { HOST, PORT, PASSWORD } = CONFIGURATION.REDIS_SERV;
    this.redis = new Redis({
      host: HOST,
      port: PORT,
      password: PASSWORD,
      maxRetriesPerRequest: null,
    });

    this.redis.on('error', (_err) => {
      /* suppress redis connection errors */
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
