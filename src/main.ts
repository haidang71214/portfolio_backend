import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import * as cookieParser from 'cookie-parser'; // 1. Import cái này
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe());
  app.use(cookieParser());
  app.enableCors({
    origin: [
      'http://localhost:8080',
      'http://localhost:3000',
      'http://admin.localhost:3000',
      process.env.PUBLIC_VERCEL_DOMAIN_ADMIN
        ? `https://${process.env.PUBLIC_VERCEL_DOMAIN_ADMIN}`
        : '',
      process.env.PUBLIC_VERCEL_DOMAIN
        ? `https://${process.env.PUBLIC_VERCEL_DOMAIN}`
        : '',
      process.env.PUBLIC_VERCEL_DOMAIN2
        ? `https://${process.env.PUBLIC_VERCEL_DOMAIN2}`
        : '',
    ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Cấu hình Swagger
  const config = new DocumentBuilder()
    .setTitle('Portfolio Backend API')
    .setDescription('Danh sách API cho hệ thống backend')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('swagger', app, document);

  console.log(`App listen on 3000`);
  await app.listen(8080);
}
bootstrap();
