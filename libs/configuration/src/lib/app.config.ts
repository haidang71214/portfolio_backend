import { IsNumber, IsOptional, IsString } from 'class-validator';

export class AppConfiguration {
  @IsNumber()
  PORT: number;

  @IsOptional()
  @IsString()
  PUBLIC_VERCEL_DOMAIN?: string;

  @IsOptional()
  @IsString()
  PUBLIC_VERCEL_DOMAIN2?: string;

  @IsOptional()
  @IsString()
  PUBLIC_VERCEL_DOMAIN_ADMIN?: string;

  constructor(data?: Partial<AppConfiguration>) {
    this.PORT =
      data?.PORT ?? (process.env['PORT'] ? Number(process.env['PORT']) : 3300);
    this.PUBLIC_VERCEL_DOMAIN =
      data?.PUBLIC_VERCEL_DOMAIN ?? process.env['PUBLIC_VERCEL_DOMAIN'];
    this.PUBLIC_VERCEL_DOMAIN2 =
      data?.PUBLIC_VERCEL_DOMAIN2 ?? process.env['PUBLIC_VERCEL_DOMAIN2'];
    this.PUBLIC_VERCEL_DOMAIN_ADMIN =
      data?.PUBLIC_VERCEL_DOMAIN_ADMIN ??
      process.env['PUBLIC_VERCEL_DOMAIN_ADMIN'];
  }
}
