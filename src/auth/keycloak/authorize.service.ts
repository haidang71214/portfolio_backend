import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import type { Jwt, JwtPayload } from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import { PrismaService } from '../../prisma/prisma.service';
import { CONFIGURATION } from '../../configurations';

export interface AuthorizeResult {
  valid: boolean;
  payload?: JwtPayload;
  userId?: string;
  role?: string;
}

@Injectable()
export class AuthorizeService {
  private readonly logger = new Logger(AuthorizeService.name);
  private readonly jwksClient: JwksClient;

  constructor(private readonly prisma: PrismaService) {
    const { KEYCLOAK_HOST, KEYCLOAK_PORT, KEYCLOAK_REALM } =
      CONFIGURATION.KEYCLOAK_CONFIG;

    const baseHost = KEYCLOAK_HOST || 'localhost';
    const host = baseHost.startsWith('http') ? baseHost : `http://${baseHost}`;

    this.jwksClient = new JwksClient({
      jwksUri: `${host}:${KEYCLOAK_PORT}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/certs`,
      cache: true,
      rateLimit: true,
    });
  }

  async verifyUserToken(token: string): Promise<AuthorizeResult> {
    const decoded = jwt.decode(token, { complete: true }) as Jwt;

    if (!decoded?.header?.kid) {
      this.logger.error('[verifyUserToken] Invalid token structure');
      return { valid: false };
    }

    try {
      const signingKey = await this.jwksClient.getSigningKey(
        decoded.header.kid,
      );
      const publicKey = signingKey.getPublicKey();
      const payload = jwt.verify(token, publicKey, {
        algorithms: ['RS256'],
      }) as JwtPayload;

      const user = await this.validateUser(payload.sub ?? '');

      return {
        valid: true,
        payload,
        userId: user.id,
        role: user.role,
      };
    } catch (error: any) {
      this.logger.error(`[verifyUserToken] ${error.message}`);
      return { valid: false };
    }
  }

  private async validateUser(keycloakId: string) {
    const user = await this.prisma.users.findFirst({
      where: { user_id: keycloakId },
      select: { id: true, role: true },
    });

    if (!user) throw new UnauthorizedException('Không tìm thấy tài khoản');
    return user;
  }
}
