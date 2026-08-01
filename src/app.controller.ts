import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ResponseDto } from '@common/interfaces/index';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): ResponseDto<string> {
    return new ResponseDto({
      data: this.appService.getHello(),
      message: 'Hello World',
      statusCode: 200,
    });
  }
}
