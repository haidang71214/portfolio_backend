import { Global, Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { EmailModule } from '../email/email.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { ShareModule } from '../shared/sharedModule.module';
import { HashModule } from '../hash/Hash.Controller';
import { RolesGuard } from './stratergy/role.guard';
import { KeyCloakHttpService } from './keycloak/keycloak-http.service';
import { AuthorizeService } from './keycloak/authorize.service';

@Global()
@Module({
  imports: [
    HashModule,
    EmailModule,
    PrismaModule,
    CloudinaryModule,
    ShareModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, RolesGuard, KeyCloakHttpService, AuthorizeService],
  exports: [AuthService, RolesGuard, KeyCloakHttpService, AuthorizeService],
})
export class AuthModule {}
