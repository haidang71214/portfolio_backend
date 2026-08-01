import { users as User, Permission } from '@prisma/client';
import { JwtPayload } from 'jsonwebtoken';

export class AuthorizedMetadata {
  userId: string | undefined;
  user: User | undefined;
  permissions: Permission[] | undefined;
  jwt: JwtPayload | undefined;

  constructor(payload?: Partial<AuthorizedMetadata>) {
    Object.assign(this, payload);
  }
}

export class AuthorizeResponse {
  valid = false;
  metadata = new AuthorizedMetadata();

  constructor(payload?: Partial<AuthorizeResponse>) {
    Object.assign(this, payload);
  }
}
