import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsDateString, IsEnum, IsArray } from 'class-validator';
import { MetricUnit, BusinessTag } from '../enums/economics.enum';

export class CreateAchievementDto {
  @ApiProperty({
    description: 'Title of the business achievement',
    example: 'Revenue Growth Optimization',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    description: 'Detailed description of the achievement',
    example: 'Led a cross-functional team to optimize pricing strategy, leading to high revenue growth.',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    description: 'Quantitative metric value',
    example: '25.5',
  })
  @IsString()
  @IsOptional()
  metricValue?: string;

  @ApiPropertyOptional({
    description: 'Unit of the quantitative metric',
    enum: MetricUnit,
    example: MetricUnit.PERCENT,
  })
  @IsEnum(MetricUnit)
  @IsOptional()
  metricUnit?: MetricUnit;

  @ApiPropertyOptional({
    description: 'Date when the achievement was reached',
    example: '2025-12-31',
    type: String,
    format: 'date',
  })
  @IsOptional()
  @IsDateString()
  achievedAt?: string;

  @ApiPropertyOptional({
    description: 'Organization or company where the achievement occurred',
    example: 'McKinsey & Company',
  })
  @IsString()
  @IsOptional()
  organization?: string;

  @ApiPropertyOptional({
    description: 'List of tools or methods used for the achievement',
    enum: BusinessTag,
    isArray: true,
    example: [BusinessTag.EXCEL, BusinessTag.FINANCIAL_MODELING],
  })
  @IsArray()
  @IsEnum(BusinessTag, { each: true })
  @IsOptional()
  tags?: BusinessTag[];
}
