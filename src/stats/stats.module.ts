import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

@Module({
  imports: [RedisModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
