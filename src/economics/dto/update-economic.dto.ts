import { PartialType } from '@nestjs/swagger';
import { CreateEconomicDto } from './create-economic.dto';

export class UpdateEconomicDto extends PartialType(CreateEconomicDto) {}
