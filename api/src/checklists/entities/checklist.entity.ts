import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { UsersEntity } from '../../users/entities/users.entity.js';
import { TripsEntity } from '../../trips/entities/trips.entity.js';

@Entity('checklists')
@Index('checklists_owner_trip_idx', ['ownerId', 'tripId'])
@Index('checklists_trip_idx', ['tripId'])
export class ChecklistEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'owner_id',
    type: 'uuid',
  })
  ownerId!: string;

  @ManyToOne(() => UsersEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'owner_id',
  })
  owner!: Relation<UsersEntity>;

  @Column({
    name: 'trip_id',
    type: 'uuid',
    nullable: true,
  })
  tripId!: string | null;

  @ManyToOne(() => TripsEntity, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'trip_id',
  })
  trip!: Relation<TripsEntity> | null;

  @Column({
    type: 'varchar',
    length: 160,
  })
  title!: string;
}
