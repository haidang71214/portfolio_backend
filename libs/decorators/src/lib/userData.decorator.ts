import { MetadataKeys } from '@common/constant/index';
import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthorizedMetadata,
  AuthorizeResponse,
} from '@common/interfaces/index';

export const UserData = createParamDecorator(
  (options: { optional?: boolean } | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();

    const userData = request[MetadataKeys.USER_DATA] as AuthorizeResponse;

    if (!userData) {
      if (options?.optional) return undefined;
      throw new UnauthorizedException('User data not found');
    }

    return new AuthorizedMetadata(userData?.metadata);
  },
);
