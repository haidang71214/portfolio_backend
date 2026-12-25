import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { MAX_IMAGE_BYTES } from '../builder/image-file';

const limits = { fileSize: MAX_IMAGE_BYTES };

/** Every upload goes through these: files wait in memory, so size must be capped. */
export const ImageFile = (field: string) => FileInterceptor(field, { limits });
export const ImageFiles = (field: string) =>
  FilesInterceptor(field, 10, { limits });
