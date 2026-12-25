import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { MetadataKeys } from '@common/constant/index';
import { RuntimeStatsService } from './runtime-stats.service';

/** One line per request. Never the real URL: it can hold emails, ids or tokens */
@Injectable()
export class RequestLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger('Request');

  constructor(private readonly stats: RuntimeStatsService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const startedAt = performance.now();
    res.once('finish', () => {
      const route = this.routePattern(req);
      const status = res.statusCode;
      this.stats.countRequest(status);
      if (route === '/health' && status < 400) return;

      const line = {
        requestId: (req as unknown as Record<string, unknown>)[
          MetadataKeys.PROCESS_ID
        ],
        method: req.method,
        route,
        status,
        durationMs: Math.round(performance.now() - startedAt),
      };
      if (status >= 500) this.logger.error(line);
      else if (status >= 400) this.logger.warn(line);
      else this.logger.log(line);
    });
    next();
  }

  private routePattern(req: Request): string {
    const path = (req.route as { path?: unknown } | undefined)?.path;
    return typeof path === 'string' ? path : 'unmatched';
  }
}
