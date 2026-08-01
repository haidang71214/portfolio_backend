import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthorizeService } from '../keycloak/authorize.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authorizeService: AuthorizeService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token không hợp lệ hoặc không tồn tại');
    }

    const token = authHeader.split(' ')[1];
    const result = await this.authorizeService.verifyUserToken(token);

    if (!result.valid) {
      throw new UnauthorizedException('Token không hợp lệ');
    }

    (request as any).user = { userId: result.userId, role: result.role };
    return true;
  }
}
