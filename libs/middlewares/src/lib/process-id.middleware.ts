import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { MetadataKeys } from '@common/constant/index';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ProcessIdMiddleware implements NestMiddleware {
  use(
    req: Request & { [key: string]: unknown },
    res: Response,
    next: NextFunction,
  ) {
    req[MetadataKeys.PROCESS_ID] = uuidv4();
    req[MetadataKeys.START_TIME] = Date.now();
    next();
  }
}
