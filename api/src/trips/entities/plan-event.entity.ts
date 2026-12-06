import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { TripsEntity } from './trips.entity.js';
import { PlacesEntity } from '../../places/entities/place.entity.js';

@Entity('plan_events')
@Check('plan_events_time_range', '("end_date" + "end_time") > ("start_date" + "start_time")')
@Index('plan_events_trip_time_idx', ['tripId', 'startDate', 'startTime', 'id'])
@Index('plan_events_place_idx', ['placeId'])
export class PlanEventsEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'trip_id',
    type: 'uuid',
  })
  tripId!: string;

  @ManyToOne(() => TripsEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'trip_id',
  })
  trip!: Relation<TripsEntity>;

  @Column({
    name: 'place_id',
    type: 'uuid',
    nullable: true,
  })
  placeId!: string | null;

  @ManyToOne(() => PlacesEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'place_id',
  })
  place!: Relation<PlacesEntity> | null;

  @Column({
    name: 'place_label_snapshot',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  placeLabelSnapshot!: string | null;

  @Column({
    type: 'varchar',
    length: 160,
  })
  title!: string;

  @Column({
    name: 'start_date',
    type: 'date',
  })
  startDate!: string;

  @Column({
    name: 'start_time',
    type: 'time',
  })
  startTime!: string;

  @Column({
    name: 'end_date',
    type: 'date',
  })
  endDate!: string;

  @Column({
    name: 'end_time',
    type: 'time',
  })
  endTime!: string;

  @Column({
    type: 'text',
    default: '',
  })
  description!: string;

  @Column({
    type: 'text',
    default: '',
  })
  photo!: string;
}
