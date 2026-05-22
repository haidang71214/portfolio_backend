import { Module } from '@nestjs/common';
import { JournalistService } from './journalist.service';
import { JournalistController } from './journalist.controller';

@Module({
  controllers: [JournalistController],
  providers: [JournalistService],
})
export class JournalistModule {}
