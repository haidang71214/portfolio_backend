import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { MetadataKeys } from '@common/constant/index';

export const Authorization = ({ secured = false }: { secured?: boolean }) => {
  const setMetadata = SetMetadata(MetadataKeys.SECURED, {
    secured,
  });
  if (secured) {
    const decorator = [ApiBearerAuth()];
    return applyDecorators(...decorator, setMetadata);
  }
  return setMetadata;
};
