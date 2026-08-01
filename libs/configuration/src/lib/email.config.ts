import { IsNumber, IsOptional, IsString } from 'class-validator';

export class EmailConfiguration {
  @IsString()
  @IsOptional()
  EMAIL_HOST?: string;

  @IsNumber()
  @IsOptional()
  EMAIL_PORT?: number;

  @IsString()
  @IsOptional()
  EMAIL_USER?: string;

  @IsString()
  @IsOptional()
  EMAIL_PASS?: string;

  constructor(data?: Partial<EmailConfiguration>) {
    this.EMAIL_HOST =
      data?.EMAIL_HOST ?? (process.env['EMAIL_HOST'] || 'smtp.gmail.com');
    this.EMAIL_PORT =
      data?.EMAIL_PORT ??
      (process.env['EMAIL_PORT'] ? Number(process.env['EMAIL_PORT']) : 587);
    this.EMAIL_USER = data?.EMAIL_USER ?? process.env['EMAIL_USER'];
    this.EMAIL_PASS = data?.EMAIL_PASS ?? process.env['EMAIL_PASS'];
  }
}
