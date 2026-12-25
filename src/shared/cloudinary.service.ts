import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { UploadApiResponse } from 'cloudinary';
import { prepareImage } from '../builder/image-file';

@Injectable()
export class CloudUploadService {
  private readonly logger = new Logger(CloudUploadService.name);

  constructor(@Inject('CLOUDINARY') private readonly cloudinary) {}
  async uploadImage(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadApiResponse> {
    const { buffer } = prepareImage(file);
    return new Promise((resolve, reject) => {
      const uploadStream = this.cloudinary.uploader.upload_stream(
        { folder },
        (error: any, result: UploadApiResponse) => {
          if (!error) return resolve(result);
          this.logger.error(
            `Cloudinary upload failed: ${error.message ?? error.code}`,
          );
          reject(
            new BadGatewayException(
              'Chưa tải được ảnh lên, bạn thử lại sau nhé',
            ),
          );
        },
      );
      uploadStream.end(buffer);
    });
  }

  async deleteImage(publicId: string): Promise<any> {
    try {
      publicId = publicId.replace(/%20/g, ' ');

      const result = await this.cloudinary.api.delete_resources([publicId], {
        resource_type: 'image',
      });
      if (result.deleted[publicId] === 'not_found') {
        throw new Error(`Image with public ID "${publicId}" not found.`);
      }
    } catch (error) {
      throw new Error('Error deleting image from Cloudinary', { cause: error });
    }
  }

  async deleteMultipleImages(publicIds: string[]): Promise<any[]> {
    try {
      const sanitizedIds = publicIds.map((id) => id.replace(/%20/g, ' '));

      const result = await this.cloudinary.api.delete_resources(sanitizedIds, {
        resource_type: 'image',
      });

      const deletionResults = sanitizedIds.map((id) => {
        if (result.deleted[id] === 'not_found') {
          return { id, status: 'not_found' };
        }
        return { id, status: 'deleted' };
      });

      return deletionResults;
    } catch (error) {
      throw new Error('Error deleting multiple images from Cloudinary', {
        cause: error,
      });
    }
  }

  async uploadMultipleImages(
    files: Express.Multer.File[],
    folder: string,
  ): Promise<UploadApiResponse[]> {
    return Promise.all(files.map((file) => this.uploadImage(file, folder)));
  }
}
