import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConsoleLogger, Logger, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { CONFIGURATION } from './configurations';
import { ProService } from './pro/pro.service';

type CorsDone = (error: Error | null, options: CorsOptions) => void;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Plain text in a terminal, one JSON object per line when written to a file
    logger: new ConsoleLogger({ json: !process.stdout.isTTY }),
  });
  app.disable('x-powered-by');
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  // A page with hand-drawn components goes past the default 100kb
  app.useBodyParser('json', { limit: '1mb' });
  app.use(cookieParser());
  // Fields no DTO declares are dropped before they reach a service
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  const OWN_ORIGINS = [
    'http://localhost:8080',
    'http://localhost:3000',
    'http://admin.localhost:3000',
    CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN_ADMIN
      ? `https://${CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN_ADMIN}`
      : '',
    CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN
      ? `https://${CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN}`
      : '',
    CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN2
      ? `https://${CONFIGURATION.APP_CONFIG.PUBLIC_VERCEL_DOMAIN2}`
      : '',
  ].filter(Boolean);
  const pro = app.get(ProService);
  // Portfolios on their owner's domain may report visits, but never with a login
  app.enableCors((request: Request, done: CorsDone) => {
    const { origin = '' } = request.headers;
    if (!origin || OWN_ORIGINS.includes(origin)) {
      return done(null, {
        origin: OWN_ORIGINS,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    }
    const host = URL.canParse(origin) ? new URL(origin).hostname : '';
    pro.find(host).then(
      (page) =>
        done(null, {
          origin: page ? origin : false,
          methods: ['GET', 'POST'],
          allowedHeaders: ['Content-Type'],
        }),
      () => done(null, { origin: false }),
    );
  });

  const port = CONFIGURATION.APP_CONFIG.PORT;
  // The list of every API is for whoever builds the site, not for visitors
  if (CONFIGURATION.IS_DEV) {
    const config = new DocumentBuilder()
      .setTitle('Portfolio Backend API')
      .setDescription('Danh sách API cho hệ thống backend')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('swagger', app, document);
    Logger.log('Swagger on http://localhost:' + port + '/swagger');
  }

  await app.listen(port);
}
bootstrap();
