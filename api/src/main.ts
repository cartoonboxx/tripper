import type { NestExpressApplication } from '@nestjs/platform-express';
import { photosDirectory } from './media/media.service.js';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { UnprocessableEntityException, ValidationPipe, VersioningType } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import { json, NextFunction, Request, Response, Router } from 'express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Keep Nest's default JSON parser for all other routes.
  app.use('/api/v1/transfer', Router().post('/', json({ limit: '10mb' })));
  app.useStaticAssets(photosDirectory(), { prefix: '/photos/', dotfiles: 'deny', index: false });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: () =>
        new UnprocessableEntityException({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Некорректные поля запроса',
            requestId: randomUUID(),
          },
        }),
    }),
  );
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.enableCors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
  });
  app.use(cookieParser());

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
