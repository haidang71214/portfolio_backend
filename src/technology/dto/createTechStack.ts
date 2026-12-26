import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { toBoolean } from '../../common/to-boolean';

export class CreateTechStackDto {
  @ApiProperty({ description: 'Tên công nghệ', example: 'NestJS' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Trạng thái hiển thị', required: false })
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  is_active?: boolean;

  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'File ảnh icon gửi lên từ Client',
    required: false,
  })
  @IsOptional()
  image?: any;

  @ApiHideProperty()
  @IsString()
  @IsOptional()
  icon_url?: string;
}
