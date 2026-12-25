import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class createAndUpdateImages {
  @ApiProperty()
  @IsNumber()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  display_order?: number;

  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'File ảnh gửi lên từ Client',
    required: false,
  })
  image?: any;

  // Controller điền sau khi tải ảnh lên, nên lúc kiểm tra dữ liệu gửi vào chưa có
  @ApiHideProperty()
  @IsString()
  @IsOptional()
  images_url?: string;
}
