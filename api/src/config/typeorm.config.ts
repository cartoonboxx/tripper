import { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

export async function getTypeORMConfig(
  configService: ConfigService,
): Promise<TypeOrmModuleOptions> {
  return {
    type: 'postgres',
    host: configService.getOrThrow<string>('POSTGRES_HOST'),
    port: Number(configService.getOrThrow<string>('POSTGRES_PORT')),
    username: configService.getOrThrow<string>('POSTGRES_USER'),
    password: configService.getOrThrow<string>('POSTGRES_PASSWORD'),
    database: configService.getOrThrow<string>('POSTGRES_DATABASE'),
    autoLoadEntities: true,
    synchronize:
      configService.get<string>('TYPEORM_SYNCHRONIZE') === 'true' ||
      (configService.get<string>('TYPEORM_SYNCHRONIZE') === undefined &&
        configService.get<string>('NODE_ENV') !== 'production'),
  };
}
