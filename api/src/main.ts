import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { UnprocessableEntityException, ValidationPipe, VersioningType } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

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
  app.use(cookieParser());

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
