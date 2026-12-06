import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { TripsEntity } from './trips.entity.js';

@Entity('day_cost_estimates')
@Check('day_cost_estimates_rub', `"currency" = 'RUB'`)
@Unique('day_cost_estimates_trip_date_unique', ['tripId', 'date'])
export class DayCostEstimatesEntity {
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
    type: 'date',
  })
  date!: string;

  @Column({
    name: 'input_hash',
    type: 'varchar',
    length: 64,
  })
  inputHash!: string;

  @Column({
    name: 'calculation_version',
    type: 'varchar',
    length: 64,
  })
  calculationVersion!: string;

  @Column({
    name: 'provider_model',
    type: 'varchar',
    length: 160,
  })
  providerModel!: string;

  @Column({
    type: 'char',
    length: 3,
    default: 'RUB',
  })
  currency!: 'RUB';

  // The caller supplies the completion time on both inserts and recalculations.
  @Column({
    name: 'calculated_at',
    type: 'timestamptz',
  })
  calculatedAt!: Date;
}
