import { TypeOrmModule } from '@nestjs/typeorm';
import { PlacesEntity } from './entities/place.entity.js';
import { TripsPlacesEntity } from './entities/trip-place.entity.js';
import { Module } from '@nestjs/common';
import { PlacesService } from './places.service.js';
import { PlacesController } from './places.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([PlacesEntity, TripsPlacesEntity])],
  controllers: [PlacesController],
  providers: [PlacesService],
})
export class PlacesModule {}
