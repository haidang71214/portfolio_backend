import { Module } from '@nestjs/common';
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

@Module({
  imports: [ConfigModule.forRoot(), AuthModule, EmailModule, UsersModule, CloudinaryModule, ProfileModule, TechnologyModule, RedisModule, JournalistModule, EconomicsModule, TemplatesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
