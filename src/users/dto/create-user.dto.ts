import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { UserMajor, UserRole } from '../../auth/dto/RegisterDto';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  email!: string;
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  password!: string;
  @IsEnum(UserRole)
  @IsNotEmpty()
  @IsEnum(UserRole)
  @ApiProperty({ enum: UserRole })
  role!: UserRole;
  @ApiProperty({ type: 'string', format: 'binary', required: false })
  images?: any;
  @ApiHideProperty()
  avartar_url!: string;
  @IsEnum(UserMajor)
  @ApiProperty({ enum: UserMajor })
  major!: UserMajor;
  @IsString()
  @ApiProperty()
  username!: string;

  @IsString()
  @IsOptional()
  @ApiProperty({ required: false })
  user_id?: string;
}
