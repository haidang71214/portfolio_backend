import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl, MaxLength, ValidateIf } from 'class-validator';

export class AddressDto {
  @IsString()
  @MaxLength(200)
  @ValidateIf((dto: AddressDto) => dto.address !== '')
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
      disallow_auth: true,
    },
    { message: 'Địa chỉ cần đầy đủ, như https://tenmien.com' },
  )
  @ApiProperty({ description: 'Main address of the website, empty to clear' })
  address!: string;
}
