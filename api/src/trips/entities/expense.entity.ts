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
import { PlanEventsEntity } from './plan-event.entity.js';
import { TripsEntity } from './trips.entity.js';
import { CategoriesEntity } from '../../categories/entities/category.entity.js';

@Entity('expenses')
@Check('expenses_category_domain', `"category_domain" = 'expenses'`)
@Check('expenses_positive_amount', '"amount" > 0')
@Check('expenses_rub', `"currency" = 'RUB'`)
@Index('expenses_trip_category_idx', ['tripId', 'categoryId'])
@Index('expenses_trip_source_event_unique', ['tripId', 'sourceEventId'], { unique: true })
export class ExpensesEntity {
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

  @Column({ name: 'source_event_id', type: 'uuid', nullable: true })
  sourceEventId!: string | null;

  @ManyToOne(() => PlanEventsEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'source_event_id', foreignKeyConstraintName: 'expenses_source_event_fk' })
  sourceEvent!: Relation<PlanEventsEntity> | null;

  @Column({
    name: 'category_id',
    type: 'uuid',
    nullable: true,
  })
  categoryId!: string | null;

  // Fixed discriminator makes the category domain part of the foreign key.
  @Column({
    name: 'category_domain',
    type: 'varchar',
    length: 16,
    default: 'expenses',
    select: false,
  })
  categoryDomain!: 'expenses';

  @ManyToOne(() => CategoriesEntity, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn([
    {
      name: 'category_id',
      referencedColumnName: 'id',
    },
    {
      name: 'category_domain',
      referencedColumnName: 'domain',
    },
  ])
  category!: Relation<CategoriesEntity> | null;

  @Column({
    type: 'varchar',
    length: 160,
  })
  title!: string;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  amount!: string;

  @Column({
    type: 'char',
    length: 3,
    default: 'RUB',
  })
  currency!: 'RUB';
}
