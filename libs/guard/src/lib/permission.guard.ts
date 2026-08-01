import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MetadataKeys } from '@common/constant/index';
import { AuthorizeResponse } from '@common/interfaces/index';
import { Permissons } from '@common/decorators/index';

export const PERMISSION_KEY = 'permissions';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get(Permissons, context.getHandler());

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userData = request[MetadataKeys.USER_DATA] as AuthorizeResponse;
    const userRole: string = userData?.metadata?.user?.role || '';
    const userPermissions: string[] = Array.isArray(
      userData?.metadata?.permissions,
    )
      ? (userData.metadata.permissions as unknown as string[])
      : [];

    const reqRoles = requiredRoles as unknown as string[];
    const hasPermission =
      userRole === 'admin' ||
      reqRoles.includes(userRole) ||
      reqRoles.some((p) => userPermissions.includes(p));

    if (!hasPermission) {
      throw new ForbiddenException('Permission denied');
    }

    return true;
  }
}
