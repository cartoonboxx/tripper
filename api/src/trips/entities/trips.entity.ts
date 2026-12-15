import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { UsersEntity } from '../../users/entities/users.entity.js';

@Entity('trips')
@Check('trips_date_range', '"end_date" >= "start_date"')
export class TripsEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'created_by_id',
    type: 'uuid',
  })
  createdById!: string;

  @ManyToOne(() => UsersEntity, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'created_by_id',
  })
  createdBy!: Relation<UsersEntity>;

  @Column({
    type: 'varchar',
    length: 160,
  })
  name!: string;

  @Column({
    type: 'varchar',
    length: 160,
  })
  country!: string;

  @Column({
    name: 'start_date',
    type: 'date',
  })
  startDate!: string;

  @Column({
    name: 'end_date',
    type: 'date',
  })
  endDate!: string;

  @Column({ type: 'boolean', default: false })
  archived!: boolean;

  @Column({
    type: 'text',
    default: '',
  })
  notes!: string;

  @Column({
    type: 'text',
    default: '',
  })
  photo!: string;
}
