import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { SiteModule } from '../site/site.module';
import { DnsService } from './dns.service';
import { DomainsController, ProController } from './pro.controller';
import { ProService } from './pro.service';

@Module({
  imports: [SiteModule, RedisModule],
  controllers: [ProController, DomainsController],
  providers: [ProService, DnsService],
  exports: [ProService],
})
export class ProModule {}
