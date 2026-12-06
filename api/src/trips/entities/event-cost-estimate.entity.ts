import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { DayCostEstimatesEntity } from './day-cost-estimate.entity.js';
import { PlanEventsEntity } from './plan-event.entity.js';

@Entity('event_cost_estimates')
@Check('event_cost_estimates_nonnegative', '"amount" >= 0')
@Unique('event_cost_estimates_event_unique', ['dayCostEstimateId', 'eventId'])
@Index('event_cost_estimates_event_idx', ['eventId'])
export class EventCostEstimatesEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'day_cost_estimate_id',
    type: 'uuid',
  })
  dayCostEstimateId!: string;

  @ManyToOne(() => DayCostEstimatesEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'day_cost_estimate_id',
  })
  dayCostEstimate!: Relation<DayCostEstimatesEntity>;

  @Column({
    name: 'event_id',
    type: 'uuid',
  })
  eventId!: string;

  @ManyToOne(() => PlanEventsEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'event_id',
  })
  event!: Relation<PlanEventsEntity>;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  amount!: string;
}
