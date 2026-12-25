import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Permission } from '@prisma/client';
import { Authorization, Permissons } from '@common/decorators/index';
import { ResponseDto } from '@common/interfaces/index';
import { AddressDto } from './address.dto';
import { FestivalDto } from './festival.dto';
import { SiteService } from './site.service';

@ApiTags('site')
@Controller('site')
export class SiteController {
  constructor(private readonly siteService: SiteService) {}

  // The website server asks for every visitor from a single address
  @Get('festivals')
  @SkipThrottle()
  async getFestivals() {
    return new ResponseDto({
      data: await this.siteService.getFestivals(),
      message: 'Festivals fetched',
      statusCode: 200,
    });
  }

  @Get('address')
  @SkipThrottle()
  async getAddress() {
    return new ResponseDto({
      data: { address: await this.siteService.getAddress() },
      message: 'Address fetched',
      statusCode: 200,
    });
  }

  @Put('admin/address')
  @Authorization({ secured: true })
  @Permissons([Permission.THEME_UPDATE])
  async setAddress(@Body() body: AddressDto) {
    return new ResponseDto({
      data: { address: await this.siteService.setAddress(body.address) },
      message: 'Address saved',
      statusCode: 200,
    });
  }

  @Put('admin/festivals/:id')
  @Authorization({ secured: true })
  @Permissons([Permission.THEME_UPDATE])
  async setFestival(@Param('id') id: string, @Body() body: FestivalDto) {
    return new ResponseDto({
      data: await this.siteService.setFestival(id, body),
      message: 'Festival saved',
      statusCode: 200,
    });
  }
}
