import { IsNumber, IsOptional, IsString } from 'class-validator';

export class KeyCloakConfiguration {
  @IsString()
  @IsOptional()
  KEYCLOAK_HOST?: string;

  @IsNumber()
  @IsOptional()
  KEYCLOAK_PORT?: number;

  @IsString()
  @IsOptional()
  KEYCLOAK_REALM?: string;

  @IsString()
  @IsOptional()
  KEYCLOAK_CLIENT_ID?: string;

  @IsString()
  @IsOptional()
  KEYCLOAK_CLIENT_SECRET?: string;

  constructor(data?: Partial<KeyCloakConfiguration>) {
    this.KEYCLOAK_HOST = data?.KEYCLOAK_HOST ?? process.env['KEYCLOAK_HOST'];
    this.KEYCLOAK_PORT =
      data?.KEYCLOAK_PORT ??
      (process.env['KEYCLOAK_PORT']
        ? Number(process.env['KEYCLOAK_PORT'])
        : undefined);
    this.KEYCLOAK_REALM = data?.KEYCLOAK_REALM ?? process.env['KEYCLOAK_REALM'];
    this.KEYCLOAK_CLIENT_ID =
      data?.KEYCLOAK_CLIENT_ID ?? process.env['KEYCLOAK_CLIENT_ID'];
    this.KEYCLOAK_CLIENT_SECRET =
      data?.KEYCLOAK_CLIENT_SECRET ?? process.env['KEYCLOAK_CLIENT_SECRET'];
  }
}
