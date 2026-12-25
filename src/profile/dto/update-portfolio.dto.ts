import {
  IsString,
  IsOptional,
  IsObject,
  IsUrl,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

// Links end up in public <a href>, so only http(s) URLs are accepted.
// An empty string is allowed: it clears the stored link.
const IsLink = (): PropertyDecorator => (target, key) => {
  ValidateIf((_, value) => value !== '' && value != null)(
    target,
    key as string,
  );
  IsUrl({ protocols: ['http', 'https'], require_protocol: true })(
    target,
    key as string,
  );
  MaxLength(255)(target, key as string);
};

export class UpdatePortfolioDto {
  @ApiPropertyOptional({
    description:
      'Tiêu đề trang portfolio (ví dụ: Hải Đăng - Senior Backend Developer)',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Đoạn giới thiệu ngắn gọn (Bio)' })
  @IsString()
  @IsOptional()
  bio?: string;

  @ApiPropertyOptional({ description: 'Link GitHub' })
  @IsLink()
  github?: string;

  @ApiPropertyOptional({ description: 'Link LinkedIn' })
  @IsLink()
  linkedin?: string;

  @ApiPropertyOptional({ description: 'Website cá nhân' })
  @IsLink()
  website?: string;

  @ApiPropertyOptional({ description: 'Địa điểm (ví dụ: Hà Nội, Việt Nam)' })
  @IsString()
  @MaxLength(150)
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ description: 'ID của theme giao diện' })
  @IsString()
  @IsOptional()
  theme_id?: string;

  @ApiPropertyOptional({
    description: `Cấu hình giao diện tùy biến (custom_config).
    Ví dụ cho ngành IT:
    { "themeColor": "#00FF00", "showGithubStats": true, "layout": "code-grid" }
    
    Ví dụ cho Nhà báo (Journalist):
    { "themeColor": "#333333", "fontFamily": "Merriweather", "layout": "magazine-style" }
    
    Ví dụ cho ngành Kinh tế (Economic):
    { "themeColor": "#003366", "showMetricsChart": true, "layout": "corporate" }
    `,
  })
  @IsObject()
  @IsOptional()
  custom_config?: Record<string, any>;
}
