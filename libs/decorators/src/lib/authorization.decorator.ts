import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { MetadataKeys } from '@common/constant/index';

/**
 * - `secured`: a valid token is required.
 * - `optional`: the route is public, but a valid token is still read so the
 *   handler can tell who is calling (use with `@UserData({ optional: true })`).
 */
export const Authorization = ({
  secured = false,
  optional = false,
}: {
  secured?: boolean;
  optional?: boolean;
}) => {
  const setMetadata = SetMetadata(MetadataKeys.SECURED, {
    secured,
    optional,
  });
  if (secured || optional) {
    const decorator = [ApiBearerAuth()];
    return applyDecorators(...decorator, setMetadata);
  }
  return setMetadata;
};
