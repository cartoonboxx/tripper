import { SessionsModule } from '../sessions/sessions.module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlacesEntity } from './entities/place.entity.js';
import { Module } from '@nestjs/common';
import { PlacesService } from './places.service.js';
import { PlacesController } from './places.controller.js';

@Module({
  imports: [SessionsModule, TypeOrmModule.forFeature([PlacesEntity])],
  controllers: [PlacesController],
  providers: [PlacesService],
})
export class PlacesModule {}
