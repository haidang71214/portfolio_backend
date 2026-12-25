import { PartialType } from '@nestjs/swagger';
import { CreateProjectDto } from './CreateProject';

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
