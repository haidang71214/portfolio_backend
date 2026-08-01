import { v2 as cloudinary } from 'cloudinary';
import { Injectable } from '@nestjs/common';
import { CONFIGURATION } from '../configurations';

@Injectable()
export class CloudynaryConfig {
  constructor() {
    const config = CONFIGURATION.CLOUDINARY_CONFIG;
    cloudinary.config({
      cloud_name: config.CLOUDINARY_NAME || config.cloudinaryName,
      api_key: config.CLOUDINARY_API_KEY || config.cloudinaryApiKey,
      api_secret: config.CLOUDINARY_API_SECRET || config.cloudinaryApiSecret,
    });
  }
}
