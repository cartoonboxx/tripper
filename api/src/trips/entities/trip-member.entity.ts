import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { UsersEntity } from '../../users/entities/users.entity.js';
import { TripsEntity } from './trips.entity.js';

export type TripMemberRole = 'organizer' | 'viewer';

@Entity('trip_members')
@Check('trip_members_role', `"role" IN ('organizer', 'viewer')`)
@Index('trip_members_user_idx', ['userId', 'tripId'])
export class TripMembersEntity {
  @PrimaryColumn('uuid', {
    name: 'trip_id',
  })
  tripId!: string;

  @PrimaryColumn('uuid', {
    name: 'user_id',
  })
  userId!: string;

  @ManyToOne(() => TripsEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'trip_id',
  })
  trip!: Relation<TripsEntity>;

  @ManyToOne(() => UsersEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
  })
  user!: Relation<UsersEntity>;

  @Column({
    type: 'varchar',
    length: 16,
  })
  role!: TripMemberRole;
}
