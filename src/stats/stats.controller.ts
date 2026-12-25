import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Authorization, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { RangeDto, ReadDto, VisitDto } from './stats.dto';
import { StatsService, type Visitor } from './stats.service';

const ok = <T>(data: T, message: string) =>
  new ResponseDto({ data, message, statusCode: 200 });

const visitorOf = (request: Request, user?: AuthorizedMetadata): Visitor => ({
  ip: request.ip ?? '',
  userAgent: request.headers['user-agent'],
  userId: user?.userId,
});

@ApiTags('stats')
@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Post('p/:slug/visit')
  @Authorization({ optional: true })
  @Throttle({ default: { ttl: 60_000, limit: 40 } })
  @HttpCode(200)
  async visit(
    @Param('slug') slug: string,
    @Body() body: VisitDto,
    @Req() request: Request,
    @UserData({ optional: true }) user?: AuthorizedMetadata,
  ) {
    const counted = await this.statsService.visit(
      slug,
      body,
      visitorOf(request, user),
    );
    return ok({ counted }, 'Visit received');
  }

  @Post('p/:slug/read')
  @Authorization({ optional: true })
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @HttpCode(200)
  async read(
    @Param('slug') slug: string,
    @Body() body: ReadDto,
    @Req() request: Request,
    @UserData({ optional: true }) user?: AuthorizedMetadata,
  ) {
    await this.statsService.read(slug, body.seconds, visitorOf(request, user));
    return ok(null, 'Reading time received');
  }

  @Get('me')
  @Authorization({ secured: true })
  async report(
    @UserData() user: AuthorizedMetadata,
    @Query() { days }: RangeDto,
  ) {
    return ok(
      await this.statsService.report(user.userId ?? '', days ?? 30),
      'Visitor numbers fetched',
    );
  }

  @Delete('me')
  @Authorization({ secured: true })
  async clear(@UserData() user: AuthorizedMetadata) {
    await this.statsService.clear(user.userId ?? '');
    return ok(null, 'Visitor numbers deleted');
  }
}
