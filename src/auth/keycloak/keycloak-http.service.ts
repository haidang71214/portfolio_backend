import {
  Injectable,
  Logger,
  InternalServerErrorException,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { CONFIGURATION } from '../../configurations';

export interface ExchangeUserTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

export interface ExchangeClientTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface CreateKeyCloakUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

@Injectable()
export class KeyCloakHttpService {
  private readonly logger = new Logger(KeyCloakHttpService.name);
  private readonly axiosInstance: AxiosInstance;
  private readonly realm: string;
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor() {
    const {
      KEYCLOAK_HOST,
      KEYCLOAK_PORT,
      KEYCLOAK_REALM,
      KEYCLOAK_CLIENT_ID,
      KEYCLOAK_CLIENT_SECRET,
    } = CONFIGURATION.KEYCLOAK_CONFIG;

    const host = KEYCLOAK_HOST?.startsWith('http')
      ? KEYCLOAK_HOST
      : `http://${KEYCLOAK_HOST}`;
    this.axiosInstance = axios.create({
      baseURL: `${host}:${KEYCLOAK_PORT}`,
    });

    this.realm = KEYCLOAK_REALM || '';
    this.clientId = KEYCLOAK_CLIENT_ID || '';
    this.clientSecret = KEYCLOAK_CLIENT_SECRET || '';
  }

  async exchangeClientToken(): Promise<ExchangeClientTokenResponse> {
    try {
      const body = new URLSearchParams();
      body.append('client_id', this.clientId);
      body.append('client_secret', this.clientSecret);
      body.append('grant_type', 'client_credentials');
      body.append('scope', 'openid');

      const { data } =
        await this.axiosInstance.post<ExchangeClientTokenResponse>(
          `/realms/${this.realm}/protocol/openid-connect/token`,
          body,
          { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
        );
      return data;
    } catch (error: any) {
      const errorDetail = error.response?.data || error.message;
      throw new InternalServerErrorException({
        message: 'Failed to exchange Keycloak client token',
        detail: errorDetail,
      });
    }
  }

  async exchangeUserToken(
    params: LoginRequest,
  ): Promise<ExchangeUserTokenResponse> {
    try {
      const body = new URLSearchParams();
      body.append('client_id', this.clientId);
      body.append('client_secret', this.clientSecret);
      body.append('grant_type', 'password');
      body.append('scope', 'openid');
      body.append('username', params.username);
      body.append('password', params.password);
      const { data } = await this.axiosInstance.post<ExchangeUserTokenResponse>(
        `/realms/${this.realm}/protocol/openid-connect/token`,
        body,
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
      );
      return data;
    } catch (error: any) {
      const errorDetail = error.response?.data || error.message;
      if (errorDetail?.error === 'invalid_grant') {
        throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
      }
      throw new InternalServerErrorException({
        message: 'Failed to exchange Keycloak user token',
        detail: errorDetail,
      });
    }
  }

  async refreshUserToken(
    refreshToken: string,
  ): Promise<ExchangeUserTokenResponse> {
    try {
      const body = new URLSearchParams();
      body.append('client_id', this.clientId);
      body.append('client_secret', this.clientSecret);
      body.append('grant_type', 'refresh_token');
      body.append('refresh_token', refreshToken);
      const { data } = await this.axiosInstance.post<ExchangeUserTokenResponse>(
        `/realms/${this.realm}/protocol/openid-connect/token`,
        body,
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
      );
      return data;
    } catch (error: any) {
      const errorDetail = error.response?.data || error.message;
      if (errorDetail?.error === 'invalid_grant') {
        throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
      }
      throw new InternalServerErrorException({
        message: 'Failed to refresh Keycloak user token',
        detail: errorDetail,
      });
    }
  }

  async revokeUserSession(refreshToken: string): Promise<void> {
    const body = new URLSearchParams();
    body.append('client_id', this.clientId);
    body.append('client_secret', this.clientSecret);
    body.append('refresh_token', refreshToken);
    await this.axiosInstance.post(
      `/realms/${this.realm}/protocol/openid-connect/logout`,
      body,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    );
  }

  /** Also ends every session, so whoever knew the old password is out. */
  async setUserPassword(keycloakId: string, password: string): Promise<void> {
    const { access_token: accessToken } = await this.exchangeClientToken();
    const user = `/admin/realms/${this.realm}/users/${keycloakId}`;
    const options = { headers: { Authorization: `Bearer ${accessToken}` } };
    try {
      await this.axiosInstance.put(
        `${user}/reset-password`,
        { type: 'password', value: password, temporary: false },
        options,
      );
      await this.axiosInstance.post(`${user}/logout`, {}, options);
    } catch (error: any) {
      throw new InternalServerErrorException({
        message: 'Failed to update password in Keycloak',
        detail: error.response?.data || error.message,
      });
    }
  }

  /** Undoes createUser. Failing here only leaves a login nobody can use. */
  async deleteUser(userId: string): Promise<void> {
    try {
      const { access_token } = await this.exchangeClientToken();
      await this.axiosInstance.delete(
        `/admin/realms/${this.realm}/users/${userId}`,
        { headers: { Authorization: `Bearer ${access_token}` } },
      );
    } catch (error: any) {
      this.logger.error(`Keycloak user was not removed: ${error.message}`);
    }
  }

  async createUser(data: CreateKeyCloakUserRequest): Promise<string> {
    const { email, firstName, lastName, password } = data;
    try {
      const { access_token: accessToken } = await this.exchangeClientToken();

      const { headers } = await this.axiosInstance.post(
        `/admin/realms/${this.realm}/users`,
        {
          firstName,
          lastName,
          email,
          username: email,
          enabled: true,
          emailVerified: true,
          credentials: [
            { type: 'password', value: password, temporary: false },
          ],
        },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );

      const userId = headers['location']?.split('/').pop();
      if (!userId)
        throw new InternalServerErrorException('User not created in Keycloak');
      return userId;
    } catch (error: any) {
      const status = error.response?.status;
      const errorDetail = error.response?.data || error.message;

      if (
        status === 409 ||
        errorDetail?.errorMessage?.includes('exists') ||
        errorDetail?.errorMessage?.includes('đã tồn tại')
      ) {
        throw new ConflictException(
          errorDetail?.errorMessage ||
            'Email hoặc username đã tồn tại trên hệ thống xác thực',
        );
      }
      if (status === 400) {
        throw new BadRequestException(
          errorDetail?.errorMessage ||
            'Thông tin đăng ký không hợp lệ với hệ thống xác thực',
        );
      }

      throw new InternalServerErrorException({
        message: 'Failed to create user in Keycloak',
        detail: errorDetail,
      });
    }
  }
}
