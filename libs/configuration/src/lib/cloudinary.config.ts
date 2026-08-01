import { IsOptional, IsString } from 'class-validator';

export class CloudinaryConfiguration {
  @IsString()
  @IsOptional()
  CLOUDINARY_NAME?: string;

  @IsString()
  @IsOptional()
  CLOUDINARY_API_KEY?: string;

  @IsString()
  @IsOptional()
  CLOUDINARY_API_SECRET?: string;

  @IsString()
  @IsOptional()
  cloudinaryName?: string;

  @IsString()
  @IsOptional()
  cloudinaryApiKey?: string;

  @IsString()
  @IsOptional()
  cloudinaryApiSecret?: string;

  constructor(data?: Partial<CloudinaryConfiguration>) {
    const name =
      data?.CLOUDINARY_NAME ||
      data?.cloudinaryName ||
      process.env['CLOUDINARY_NAME'] ||
      process.env['COUDINARY_NAME'];

    const apiKey =
      data?.CLOUDINARY_API_KEY ||
      data?.cloudinaryApiKey ||
      process.env['CLOUDINARY_API_KEY'] ||
      process.env['COUDINARY_API_KEY'];

    const apiSecret =
      data?.CLOUDINARY_API_SECRET ||
      data?.cloudinaryApiSecret ||
      process.env['CLOUDINARY_API_SECRET'];

    this.CLOUDINARY_NAME = name;
    this.CLOUDINARY_API_KEY = apiKey;
    this.CLOUDINARY_API_SECRET = apiSecret;

    this.cloudinaryName = name;
    this.cloudinaryApiKey = apiKey;
    this.cloudinaryApiSecret = apiSecret;
  }
}
