import {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
  HttpException,
  Logger,
} from '@nestjs/common';
import { map, catchError, Observable } from 'rxjs';
import { Request } from 'express';
import { MetadataKeys } from '@common/constant/index';
import { ResponseDto } from '@common/interfaces/index';
import { describeError } from '@common/utils/lib/describe-error';
import { safeError } from '@common/utils/lib/safe-error';

export class ExceptionInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ExceptionInterceptor.name);
  intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Observable<any> | Promise<Observable<any>> {
    const ctx = context.switchToHttp();

    const request: Request & {
      [MetadataKeys.PROCESS_ID]: string;
      [MetadataKeys.START_TIME]: number;
    } = ctx.getRequest();
    const processID = request?.[MetadataKeys.PROCESS_ID] || 'unknown';
    const startTime = request?.[MetadataKeys.START_TIME] || Date.now();
    return next.handle().pipe(
      map((data: ResponseDto<unknown>) => {
        const durationMs = Date.now() - startTime;
        data.processId = processID;
        data.duration = `${durationMs} ms`;
        return data;
      }),
      catchError((error) => {
        const durationMs = Date.now() - startTime;

        const { status, message } = safeError(error);

        // Expected errors already show up as a 4xx line in the request log
        if (status >= 500) {
          this.logger.error({ requestId: processID, ...describeError(error) });
        }

        throw new HttpException(
          new ResponseDto({
            data: null,
            message: message as string,
            statusCode: status,
            duration: `${durationMs} ms`,
            processId: processID,
          }),
          status,
        );
      }),
    );
  }
}
