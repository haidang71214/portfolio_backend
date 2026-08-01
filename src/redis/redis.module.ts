import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { REDIS_PROVIDER } from '@common/constant/index';

@Global()
@Module({
  providers: [
    RedisService,
    {
      provide: REDIS_PROVIDER.REDIS_CLIENT,
      useFactory: (redisService: RedisService) => redisService.redis,
      inject: [RedisService],
    },
  ],
  exports: [RedisService, REDIS_PROVIDER.REDIS_CLIENT],
})
export class RedisModule {}
