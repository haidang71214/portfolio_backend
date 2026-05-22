import { Module } from '@nestjs/common';
import { EconomicsService } from './economics.service';
import { EconomicsController } from './economics.controller';

@Module({
  controllers: [EconomicsController],
  providers: [EconomicsService],
})
export class EconomicsModule {}
