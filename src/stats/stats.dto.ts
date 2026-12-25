import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class VisitDto {
  @ApiProperty()
  @IsBoolean()
  phone: boolean;

  @ApiPropertyOptional({ description: 'document.referrer' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  from?: string;
}

export class ReadDto {
  @ApiProperty({ description: 'Seconds on screen for each block id' })
  @IsObject()
  seconds: Record<string, unknown>;
}

export const RANGES = [7, 30, 90] as const;

export class RangeDto {
  @ApiPropertyOptional({ enum: RANGES })
  @Type(() => Number)
  @IsIn(RANGES)
  @IsOptional()
  days?: number;
}
