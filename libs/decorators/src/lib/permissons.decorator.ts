import { Permission } from '@prisma/client';
import { Reflector } from '@nestjs/core';

export const Permissons = Reflector.createDecorator<Permission[]>();
