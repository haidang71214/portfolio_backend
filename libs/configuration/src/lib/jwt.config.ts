import { IsOptional, IsString } from 'class-validator';

export class JwtConfiguration {
  @IsString()
  @IsOptional()
  JWT_PRIVATE_KEY_PATH?: string;

  @IsString()
  @IsOptional()
  JWT_PUBLIC_KEY_PATH?: string;

  @IsString()
  @IsOptional()
  JWT_REFRESH_PRIVATE_KEY_PATH?: string;

  @IsString()
  @IsOptional()
  JWT_REFRESH_PUBLIC_KEY_PATH?: string;

  constructor(data?: Partial<JwtConfiguration>) {
    this.JWT_PRIVATE_KEY_PATH =
      data?.JWT_PRIVATE_KEY_PATH ??
      (process.env['JWT_PRIVATE_KEY_PATH'] || 'keys/private.key');
    this.JWT_PUBLIC_KEY_PATH =
      data?.JWT_PUBLIC_KEY_PATH ??
      (process.env['JWT_PUBLIC_KEY_PATH'] || 'keys/public.key');
    this.JWT_REFRESH_PRIVATE_KEY_PATH =
      data?.JWT_REFRESH_PRIVATE_KEY_PATH ??
      (process.env['JWT_REFRESH_PRIVATE_KEY_PATH'] ||
        'keys/refresh_private.key');
    this.JWT_REFRESH_PUBLIC_KEY_PATH =
      data?.JWT_REFRESH_PUBLIC_KEY_PATH ??
      (process.env['JWT_REFRESH_PUBLIC_KEY_PATH'] || 'keys/refresh_public.key');
  }
}
