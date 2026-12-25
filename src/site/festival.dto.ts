import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Max, Min } from 'class-validator';

export const FESTIVALS = [
  'tet-duong',
  'tet-nguyen-dan',
  'trung-thu',
  'giang-sinh',
] as const;
export type FestivalId = (typeof FESTIVALS)[number];

export class FestivalDto {
  @IsBoolean()
  @ApiProperty()
  enabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(14)
  @ApiProperty({ description: 'Days before the festival when it starts' })
  before!: number;

  @IsInt()
  @Min(1)
  @Max(15)
  @ApiProperty({ description: 'How many days it stays' })
  days!: number;
}
