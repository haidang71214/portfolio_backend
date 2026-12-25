import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class DomainDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  @ApiProperty({ example: 'tenban.com' })
  host!: string;
}

export class PlanDto {
  @ValidateIf((dto: PlanDto) => dto.until !== null)
  @IsDateString()
  @ApiProperty({ nullable: true, description: 'Pro until then, null to end' })
  until!: string | null;
}
