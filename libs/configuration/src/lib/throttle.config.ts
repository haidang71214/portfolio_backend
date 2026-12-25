import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerModuleOptions } from '@nestjs/throttler';

export const ThrotllerProvider = ThrottlerModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService): ThrottlerModuleOptions => {
    return {
      throttlers: [
        {
          // THROTTLE_TTL is in seconds; one page can need a dozen requests
          ttl: Number(config.get<number>('THROTTLE_TTL', 60)) * 1000,
          limit: Number(config.get<number>('THROTTLE_LIMIT', 300)),
        },
      ],
      errorMessage: 'Bạn thao tác hơi nhanh, đợi một phút rồi thử lại nhé',
      storage: (() => {
        const storage = new ThrottlerStorageRedisService({
          host: config.get<string>('REDIS_HOST'),
          port: config.get<number>('REDIS_PORT'),
          password: config.get<string>('REDIS_PASSWORD'),
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        });
        storage.redis.on('error', () => {
          /* suppress error */
        });
        // Without Redis the site keeps working, just without counting
        const count = storage.increment.bind(storage);
        storage.increment = (...args) =>
          count(...args).catch(() => ({
            totalHits: 1,
            timeToExpire: 0,
            isBlocked: false,
            timeToBlockExpire: 0,
          }));
        return storage;
      })(),
    };
  },
});
