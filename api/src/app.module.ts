import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { getTypeORMConfig } from './config/typeorm.config.js';
import { UsersModule } from './users/users.module.js';
import { TripsModule } from './trips/trips.module.js';
import { PlacesModule } from './places/places.module.js';
import { ChecklistsModule } from './checklists/checklists.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { MediaModule } from './media/media.module.js';
import { SessionsModule } from './sessions/sessions.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: getTypeORMConfig,
      inject: [ConfigService],
    }),
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
    UsersModule,
    TripsModule,
    PlacesModule,
    ChecklistsModule,
    CategoriesModule,
    MediaModule,
    SessionsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
