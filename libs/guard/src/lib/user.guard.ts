import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Logger,
  UnauthorizedException,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { JwksClient, SigningKeyNotFoundError } from 'jwks-rsa';
import type { Redis } from 'ioredis';
import { MetadataKeys, REDIS_PROVIDER } from '@common/constant/index';
import { RedisKeys } from '../../../utils/src/lib/redis-key.until';
import { PrismaService } from '../../../../src/prisma/prisma.service';
import {
  AuthorizedMetadata,
  AuthorizeResponse,
} from '@common/interfaces/index';

@Injectable()
export class UserGuard implements CanActivate, OnModuleInit {
  private readonly logger = new Logger(UserGuard.name);
  private jwksClient!: JwksClient;

  constructor(
    private readonly reflector: Reflector,
    @Inject(REDIS_PROVIDER.REDIS_CLIENT) private readonly redis: Redis,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const { KEYCLOAK_HOST, KEYCLOAK_PORT, KEYCLOAK_REALM } = process.env;
    const baseHost = KEYCLOAK_HOST || 'localhost';
    const host = baseHost.startsWith('http') ? baseHost : `http://${baseHost}`;
    const port = KEYCLOAK_PORT || '2001';
    const realm = KEYCLOAK_REALM || '';
    const jwksUri = `${host}:${port}/realms/${realm}/protocol/openid-connect/certs`;

    this.jwksClient = new JwksClient({
      jwksUri,
      cache: true,
      rateLimit: true,
    });
  }

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const authOptions = this.reflector.get<{
      secured: boolean;
      optional?: boolean;
    }>(MetadataKeys.SECURED, context.getHandler());

    const request = context.switchToHttp().getRequest();

    if (!authOptions?.secured) {
      if (authOptions?.optional && this.extractToken(request)) {
        // Public route: a bad token only means the caller is anonymous.
        return this.verifyToken(request).catch(() => true);
      }
      return true;
    }

    return this.verifyToken(request);
  }

  private async verifyToken(request: any): Promise<boolean> {
    try {
      const token = this.extractToken(request);
      if (!token) throw new UnauthorizedException('No token provided');

      const cacheKey = this.buildCacheKey(token);

      const cached = await this.redis.get(cacheKey);
      if (cached) {
        const cachedData = JSON.parse(cached) as AuthorizeResponse;
        await this.assertNotEnded(cachedData.metadata?.jwt);
        request[MetadataKeys.USER_DATA] = cachedData;
        request.user = {
          userId: cachedData.metadata?.userId,
          role: cachedData.metadata?.user?.role,
          ...cachedData.metadata?.jwt,
        };
        return true;
      }

      const decoded = jwt.decode(token, { complete: true });
      if (!decoded?.header?.kid) {
        throw new UnauthorizedException('Invalid token structure');
      }

      const signingKey = await this.jwksClient.getSigningKey(
        decoded.header.kid,
      );

      const publicKey = signingKey.getPublicKey();

      const payload = jwt.verify(token, publicKey, {
        algorithms: ['RS256'],
      }) as jwt.JwtPayload;
      // The same key also signs ID tokens and the tokens of other clients
      if (
        payload.typ !== 'Bearer' ||
        payload.azp !== process.env.KEYCLOAK_CLIENT_ID
      ) {
        throw new UnauthorizedException('Token is not for this app');
      }

      await this.assertNotEnded(payload);

      // Query local database for user information
      const user = await this.prisma.users.findFirst({
        where: { user_id: payload.sub! },
      });

      if (!user) {
        throw new UnauthorizedException('User not found in local database');
      }

      const { pass, refresh_token, resetToken, ...userWithoutSecrets } = user;

      const authorizedMetadata = new AuthorizedMetadata({
        userId: user.id,
        user: userWithoutSecrets as any,
        permissions: (user.permissions as any) || [],
        jwt: payload,
      });

      const authorizeResponse = new AuthorizeResponse({
        valid: true,
        metadata: authorizedMetadata,
      });

      request[MetadataKeys.USER_DATA] = authorizeResponse;
      request.user = {
        userId: user.id,
        role: user.role,
        ...payload,
      };

      const ttl = payload.exp
        ? payload.exp - Math.floor(Date.now() / 1000)
        : 3600;
      // Short, so that a changed role or permission takes effect within a minute
      const cacheFor = Math.min(ttl, 60);

      if (cacheFor > 0) {
        await this.redis.set(
          cacheKey,
          JSON.stringify(authorizeResponse),
          'EX',
          cacheFor,
        );
      }

      return true;
    } catch (error: any) {
      this.logger.error(`Token verification failed: ${error.message}`);
      if (error instanceof UnauthorizedException) throw error;
      // 401 (not 403) so the client knows it should refresh its access token.
      if (
        error instanceof jwt.JsonWebTokenError ||
        error instanceof SigningKeyNotFoundError
      ) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }

  // Logging out or changing the password ends access tokens before they expire
  private async assertNotEnded(payload?: jwt.JwtPayload) {
    if (!payload?.sub) return;
    const [ended, from] = await Promise.all([
      payload.sid && this.redis.get(RedisKeys.EndedSession(payload.sid)),
      this.redis.get(RedisKeys.TokensFrom(payload.sub)),
    ]);
    if (ended || (from && (payload.iat ?? 0) < Number(from))) {
      throw new UnauthorizedException('Session has ended');
    }
  }

  private extractToken(request: any): string | null {
    const authHeader: string = request.headers?.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }
    return request.cookies?.accessToken || null;
  }

  private buildCacheKey(token: string): string {
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    return `user-token:${hash}`;
  }
}
