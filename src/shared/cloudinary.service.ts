import { Inject, Injectable } from '@nestjs/common';
import { UploadApiResponse } from 'cloudinary';

@Injectable()
export class CloudUploadService {
  constructor(@Inject('CLOUDINARY') private readonly cloudinary) {}
  async uploadImage(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = this.cloudinary.uploader.upload_stream(
        { folder },

        (error: any, result: UploadApiResponse) => {
          if (error) {
            reject(error);
            throw new Error('Lỗi');
          } else {
            resolve(result);
          }
        },
      );
      uploadStream.end(file.buffer);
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

  async uploadVideo(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = this.cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'video',
        },
        (error: any, result: UploadApiResponse) => {
          if (error) {
            reject(error);
            throw new Error('Lỗi');
          } else {
            resolve(result);
          }
        },
      );
      uploadStream.end(file.buffer);
    });
  }

  async deleteVideo(publicId: string): Promise<any> {
    try {
      publicId = publicId.replace(/%20/g, ' ');

      const result = await this.cloudinary.api.delete_resources([publicId], {
        resource_type: 'video',
      });
      if (result.deleted[publicId] === 'not_found') {
        throw new Error(`Video with public ID "${publicId}" not found.`);
      }
    } catch (error) {
      throw new Error('Error deleting video from Cloudinary', { cause: error });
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
    try {
      const uploadPromises = files.map((file) =>
        this.uploadImage(file, folder),
      );
      const uploadResults = await Promise.all(uploadPromises);
      return uploadResults;
    } catch (error) {
      throw new Error('Error uploading multiple images to Cloudinary', {
        cause: error,
      });
    }
  }
}
