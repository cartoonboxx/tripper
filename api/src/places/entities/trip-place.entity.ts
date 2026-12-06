import { Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { TripsEntity } from '../../trips/entities/trips.entity.js';
import { PlacesEntity } from './place.entity.js';

@Entity('trip_places')
@Index('trip_places_place_idx', ['placeId'])
export class TripsPlacesEntity {
  @PrimaryColumn('uuid', {
    name: 'trip_id',
  })
  tripId!: string;

  @PrimaryColumn('uuid', {
    name: 'place_id',
  })
  placeId!: string;

  @ManyToOne(() => TripsEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'trip_id',
  })
  trip!: Relation<TripsEntity>;

  @ManyToOne(() => PlacesEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'place_id',
  })
  place!: Relation<PlacesEntity>;
}
