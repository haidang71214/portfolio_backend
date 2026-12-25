import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Permission } from '@prisma/client';
import { Authorization, Permissons, UserData } from '@common/decorators/index';
import { AuthorizedMetadata, ResponseDto } from '@common/interfaces/index';
import { DomainDto, PlanDto } from './pro.dto';
import { ProService } from './pro.service';

const ok = <T>(data: T, message: string) =>
  new ResponseDto({ data, message, statusCode: 200 });

@ApiTags('pro')
@Controller('pro')
export class ProController {
  constructor(private readonly pro: ProService) {}

  @Get('me')
  @Authorization({ secured: true })
  async mine(@UserData() user: AuthorizedMetadata) {
    return ok(await this.pro.mine(user.userId ?? ''), 'Plan fetched');
  }

  @Put('domain')
  @Authorization({ secured: true })
  async claim(@UserData() user: AuthorizedMetadata, @Body() body: DomainDto) {
    return ok(await this.pro.claim(user.userId ?? '', body.host), 'Saved');
  }

  @Post('domain/check')
  @Authorization({ secured: true })
  @Throttle({ default: { ttl: 60_000, limit: 12 } })
  @HttpCode(200)
  async check(@UserData() user: AuthorizedMetadata) {
    return ok(await this.pro.check(user.userId ?? ''), 'Domain checked');
  }

  @Delete('domain')
  @Authorization({ secured: true })
  async remove(@UserData() user: AuthorizedMetadata) {
    return ok(await this.pro.remove(user.userId ?? ''), 'Domain removed');
  }

  @Put('admin/users/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.USER_UPDATE])
  async setPlan(@Param('id') id: string, @Body() body: PlanDto) {
    return ok(await this.pro.setPlan(id, body.until), 'Plan saved');
  }
}

/** Asked by the proxy and the website server, not by people. */
@ApiTags('pro')
@Controller('domains')
@SkipThrottle()
export class DomainsController {
  constructor(private readonly pro: ProService) {}

  // Caddy: any 2xx means the certificate may be issued
  @Get('ask')
  async ask(@Query('domain') domain?: string) {
    if (
      typeof domain !== 'string' ||
      !(await this.pro.mayHaveCertificate(domain.toLowerCase()))
    ) {
      throw new NotFoundException('Tên miền này chưa nối với DenDen');
    }
    return ok(null, 'Known domain');
  }

  @Get('page/:host')
  async page(@Param('host') host: string) {
    const page = await this.pro.find(host);
    if (!page) throw new NotFoundException('Tên miền này chưa nối với DenDen');
    return ok(page, 'Domain found');
  }
}
