import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class SaveDraftDto {
  @ApiProperty({ description: 'Trang gồm theme và danh sách khối' })
  @IsObject()
  doc: Record<string, unknown>;

  @ApiProperty({ description: 'Số phiên bản mà trình duyệt đang sửa' })
  @IsInt()
  @Min(1)
  version: number;
}

export class PublishDto {
  @ApiProperty({ description: 'Số phiên bản bản nháp cần xuất bản' })
  @IsInt()
  @Min(1)
  version: number;
}

export class PageSettingsDto {
  @ApiPropertyOptional({ example: 'hai-dang' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ description: 'Tắt để người ngoài không mở được link' })
  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;

  @ApiPropertyOptional({ description: 'Tắt để không đếm lượt xem' })
  @IsBoolean()
  @IsOptional()
  countVisits?: boolean;
}

export class SaveComponentDto {
  @ApiProperty({ example: 'Chữ ký của tôi' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ description: 'Bản vẽ làm trong app' })
  @IsObject()
  @IsOptional()
  design?: Record<string, unknown>;
}
