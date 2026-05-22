import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

// Reuse the same enum as in the users schema
export enum TemplateMajor {
  IT = 'it',
  JOURNALIST = 'journalist',
  DESIGNER = 'designer',
  ECONOMICS = 'economics',
  OTHER = 'other',  
}

export class CreateTemplateDto {
  @ApiProperty({
    description: 'Display name of the template',
    example: 'Code Grid Dark',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Unique URL-friendly slug for the template',
    example: 'code-grid-dark',
  })
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiPropertyOptional({
    description: 'Short description of the template',
    example: 'A sleek dark theme for developers to showcase projects.',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Target profession this template is designed for',
    enum: TemplateMajor,
    example: TemplateMajor.IT,
  })
  @IsEnum(TemplateMajor)
  @IsNotEmpty()
  targetMajor: TemplateMajor;

  @ApiPropertyOptional({
    description: 'Price of the template in VND (0 = free)',
    example: 99000,
    type: Number,
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  price?: number;

  @ApiPropertyOptional({
    description: 'Maximum number of users who can purchase this template (null = unlimited)',
    example: 100,
    type: Number,
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  stockLimit?: number;

  @ApiPropertyOptional({
    description: 'Default theme config as a JSON string (e.g. layout, colors, fonts)',
    example: '{"layout":"code-grid","primaryColor":"#00FF00","fontFamily":"Fira Code"}',
    type: String,
  })
  @IsString()
  @IsOptional()
  defaultConfig?: string;

  @ApiPropertyOptional({
    description: 'Upload preview images for this template (multiple files)',
    type: 'array',
    items: {
      type: 'string',
      format: 'binary',
    },
  })
  @IsOptional()
  images?: any[];

  @ApiHideProperty()
  @IsOptional()
  previewImageUrls?: string[];

  @ApiPropertyOptional({
    description: 'Whether this template is active and available for use',
    example: true,
    type: Boolean,
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  isActive?: boolean;
}
