import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsDateString, IsEnum, IsArray } from 'class-validator';
import { ResearchTag } from '../enums/economics.enum';

export class CreateResearchDto {
  @ApiProperty({
    description: 'Title of the economic research or report',
    example: 'Vietnam Retail Market Analysis 2026',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    description: 'Organization or client hosting the report',
    example: 'Boston Consulting Group',
  })
  @IsString()
  @IsOptional()
  organization?: string;

  @ApiPropertyOptional({
    description: 'Brief summary or abstract of the report',
    example: 'An overview of consumer behavior shifting towards digital channels in Vietnam.',
  })
  @IsString()
  @IsOptional()
  summary?: string;

  @ApiPropertyOptional({
    description: 'Report document file (PDF or general file upload)',
    type: 'string',
    format: 'binary',
  })
  @IsOptional()
  image?: any; // Name matching user preferences for file uploads

  @ApiHideProperty()
  @IsString()
  @IsOptional()
  fileUrl?: string;

  @ApiPropertyOptional({
    description: 'Publication date of the report',
    example: '2026-03-01',
    type: String,
    format: 'date',
  })
  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({
    description: 'Research tags',
    enum: ResearchTag,
    isArray: true,
    example: [ResearchTag.MARKET_RESEARCH, ResearchTag.DATA_ANALYSIS],
  })
  @IsArray()
  @IsEnum(ResearchTag, { each: true })
  @IsOptional()
  tags?: ResearchTag[];
}
