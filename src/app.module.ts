import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { EmailModule } from './email/email.module';
import { UsersModule } from './users/users.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { ConfigModule } from '@nestjs/config';
import { ProfileModule } from './profile/profile.module';
import { TechnologyModule } from './technology/technology.module';
import { RedisModule } from './redis/redis.module';
import { JournalistModule } from './journalist/journalist.module';
import { EconomicsModule } from './economics/economics.module';
import { TemplatesModule } from './templates/templates.module';
import { BuilderModule } from './builder/builder.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { SiteModule } from './site/site.module';
import { ProModule } from './pro/pro.module';
import { StatsModule } from './stats/stats.module';
import { CONFIGURATION } from './configurations';

import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ExceptionInterceptor } from '@common/interceptors/lib/exception.interceptors';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ThrotllerProvider } from '@common/configuration/index';
import { PermissionGuard, UserGuard } from '@common/guard/index';
import { ProcessIdMiddleware } from '@common/middlewares/index';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [() => CONFIGURATION] }),
    ThrotllerProvider,
    AuthModule,
    EmailModule,
    UsersModule,
    CloudinaryModule,
    ProfileModule,
    TechnologyModule,
    RedisModule,
    JournalistModule,
    EconomicsModule,
    TemplatesModule,
    BuilderModule,
    MonitoringModule,
    SiteModule,
    StatsModule,
    ProModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ExceptionInterceptor },
    { provide: APP_GUARD, useClass: UserGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    AppService,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ProcessIdMiddleware).forRoutes('*');
  }
}
