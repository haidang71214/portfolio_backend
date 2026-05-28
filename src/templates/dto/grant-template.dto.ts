import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEmail } from 'class-validator';

export class GrantTemplateDto {
  @ApiProperty({
    description: 'Email of the user to grant the template to',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'ID of the template/theme to grant',
    example: 'uuid-theme-here',
  })
  @IsString()
  @IsNotEmpty()
  themeId: string;

  @ApiPropertyOptional({
    description: 'Expiration date for the template access (optional, null = unlimited)',
    example: '2026-12-31T23:59:59.000Z',
  })
  @IsOptional()
  @IsString()
  expiresAt?: string;
}
