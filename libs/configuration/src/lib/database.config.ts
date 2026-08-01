import { IsNumber, IsOptional, IsString } from 'class-validator';

export class DatabaseConfiguration {
  @IsString()
  @IsOptional()
  DB_HOST?: string;

  @IsNumber()
  @IsOptional()
  DB_PORT?: number;

  @IsString()
  @IsOptional()
  DB_USER?: string;

  @IsString()
  @IsOptional()
  DB_PASSWORD?: string;

  @IsString()
  @IsOptional()
  DB_NAME?: string;

  @IsString()
  @IsOptional()
  DATABASE_URL?: string;

  constructor(data?: Partial<DatabaseConfiguration>) {
    this.DB_HOST = data?.DB_HOST ?? (process.env['DB_HOST'] || 'localhost');
    this.DB_PORT =
      data?.DB_PORT ??
      (process.env['DB_PORT'] ? Number(process.env['DB_PORT']) : 3306);
    this.DB_USER = data?.DB_USER ?? process.env['DB_USER'];
    this.DB_PASSWORD = data?.DB_PASSWORD ?? process.env['DB_PASSWORD'];
    this.DB_NAME = data?.DB_NAME ?? process.env['DB_NAME'];
    this.DATABASE_URL = data?.DATABASE_URL ?? process.env['DATABASE_URL'];
  }
}
