import { Global, Module } from '@nestjs/common';
import { HashService } from './Hash.Service';
@Global()
@Module({
  providers: [HashService],
  exports: [HashService],
})
export class HashModule {}
