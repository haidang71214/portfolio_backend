import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { RequestLogMiddleware } from './request-log.middleware';
import { RuntimeStatsService } from './runtime-stats.service';

@Module({
  controllers: [HealthController],
  providers: [HealthService, RuntimeStatsService],
})
export class MonitoringModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLogMiddleware).forRoutes('*');
  }
}
