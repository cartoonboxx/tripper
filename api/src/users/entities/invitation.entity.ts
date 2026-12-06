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
import { UsersEntity } from './users.entity.js';
import { TripsEntity } from '../../trips/entities/trips.entity.js';

@Entity('invitations')
@Check('invitations_max_uses', '"max_uses" > 0')
@Check('invitations_use_count', '"use_count" >= 0 AND "use_count" <= "max_uses"')
@Index('invitations_trip_idx', ['tripId'])
export class InvitationsEntity {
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
    name: 'token_hash',
    type: 'varchar',
    length: 64,
    unique: true,
  })
  tokenHash!: string;

  @Column({
    name: 'expires_at',
    type: 'timestamptz',
  })
  expiresAt!: Date;

  @Column({
    name: 'revoked_at',
    type: 'timestamptz',
    nullable: true,
  })
  revokedAt!: Date | null;

  @Column({
    name: 'max_uses',
    type: 'integer',
  })
  maxUses!: number;

  @Column({
    name: 'use_count',
    type: 'integer',
    default: 0,
  })
  useCount!: number;
}
