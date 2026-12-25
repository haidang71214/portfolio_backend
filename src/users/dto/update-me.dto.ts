import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { UpdateUserDto } from './update-user.dto';

export class UpdateMeDto extends UpdateUserDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  @ApiProperty({ required: false, description: 'Needed to set a new password' })
  current_password?: string;
}
