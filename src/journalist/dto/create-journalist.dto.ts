import {
  ApiHideProperty,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUrl,
  IsDateString,
  IsEnum,
  IsArray,
} from 'class-validator';
import { JournalistCategory, JournalistTag } from '../enums/journalist.enum';

export class CreateJournalistDto {
  @ApiProperty({
    description: 'Title of the article',
    example: 'Rising Sea Levels in Coastal Regions',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    description: 'Brief summary or sapo of the article',
    example:
      'An in-depth analysis of environmental changes impacting coastal cities.',
  })
  @IsString()
  @IsOptional()
  summary?: string;

  @ApiProperty({
    description: 'The online URL where the article is published',
    example: 'https://vnexpress.net/rising-sea-levels-coastal-regions',
    required: true,
  })
  @IsUrl()
  @IsNotEmpty()
  contentUrl: string;

  @ApiProperty({
    description: 'Name of the publishing agency or newspaper company',
    example: 'VnExpress',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  publisherName: string;

  @ApiPropertyOptional({
    description: 'General category of the article',
    enum: JournalistCategory,
    example: JournalistCategory.ENVIRONMENT,
  })
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsEnum(JournalistCategory)
  @IsOptional()
  category?: JournalistCategory;

  @ApiPropertyOptional({
    description: 'Publication date of the article',
    example: '2026-05-21',
    type: String,
    format: 'date',
  })
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({
    description: 'Upload a thumbnail image file for the article',
    type: 'string',
    format: 'binary',
  })
  @IsOptional()
  image?: any;

  @ApiHideProperty()
  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @ApiPropertyOptional({
    description: 'List of tags associated with the article style or topic',
    enum: JournalistTag,
    isArray: true,
    example: [JournalistTag.INVESTIGATION, JournalistTag.REPORTAGE],
  })
  @IsArray()
  @IsEnum(JournalistTag, { each: true })
  @IsOptional()
  tags?: JournalistTag[];
}
