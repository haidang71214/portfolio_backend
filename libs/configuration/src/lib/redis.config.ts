import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class RedisConfiguration {
  @IsString()
  @IsNotEmpty()
  HOST!: string;

  @IsNumber()
  @IsNotEmpty()
  PORT!: number;

  @IsString()
  @IsOptional()
  PASSWORD?: string;

  @IsNumber()
  @IsOptional()
  TTL?: number;

  constructor(data?: Partial<RedisConfiguration>) {
    this.HOST = data?.HOST || process.env['REDIS_HOST'] || 'localhost';
    this.PORT = data?.PORT || Number(process.env['REDIS_PORT']) || 6379;
    this.PASSWORD = data?.PASSWORD || process.env['REDIS_PASSWORD'];
    this.TTL = data?.TTL || Number(process.env['TIME_TO_LIVE']) || 3600;
  }
}
