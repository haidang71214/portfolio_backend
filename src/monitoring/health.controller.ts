import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { ResponseDto } from '@common/interfaces/index';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  // The throttler counts in Redis, so with it this route would hang when Redis is down
  @Get()
  @SkipThrottle()
  async check(@Res({ passthrough: true }) res: Response) {
    const report = await this.healthService.check();
    const statusCode =
      report.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
    res.status(statusCode);
    return new ResponseDto({
      data: report,
      message: report.status,
      statusCode,
    });
  }
}
