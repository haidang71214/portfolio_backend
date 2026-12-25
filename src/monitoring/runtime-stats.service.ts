import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

const REPORT_EVERY_MS = 10 * 60 * 1000;
const toMb = (bytes: number) => Math.round(bytes / 1024 / 1024);

/** Writes memory use and request counts to the log every ten minutes */
@Injectable()
export class RuntimeStatsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Runtime');
  private timer?: NodeJS.Timeout;
  private requests = 0;
  private serverErrors = 0;

  onModuleInit() {
    this.timer = setInterval(() => this.report(), REPORT_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  countRequest(status: number) {
    this.requests++;
    if (status >= 500) this.serverErrors++;
  }

  report() {
    const { rss, heapUsed } = process.memoryUsage();
    this.logger.log({
      uptimeMinutes: Math.round(process.uptime() / 60),
      memoryMb: toMb(rss),
      heapMb: toMb(heapUsed),
      requests: this.requests,
      serverErrors: this.serverErrors,
    });
    this.requests = 0;
    this.serverErrors = 0;
  }
}
