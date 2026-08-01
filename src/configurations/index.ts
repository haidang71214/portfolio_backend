import 'dotenv/config';
import { ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import {
  AppConfiguration,
  BaseConfiguration,
  CloudinaryConfiguration,
  KeyCloakConfiguration,
  RedisConfiguration,
} from '@common/configuration/index';
class Configuration extends BaseConfiguration {
  @ValidateNested()
  @Type(() => AppConfiguration)
  APP_CONFIG = new AppConfiguration();
  @ValidateNested()
  @Type(() => RedisConfiguration)
  REDIS_SERV = new RedisConfiguration();
  @ValidateNested()
  @Type(() => KeyCloakConfiguration)
  KEYCLOAK_CONFIG = new KeyCloakConfiguration();
  @ValidateNested()
  @Type(() => CloudinaryConfiguration)
  CLOUDINARY_CONFIG = new CloudinaryConfiguration();
}

export const CONFIGURATION = new Configuration();
export type TConfiguration = typeof CONFIGURATION;

CONFIGURATION.validate();
