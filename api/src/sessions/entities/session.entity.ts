import type { PushSubscription } from 'web-push';
import type { Relation } from 'typeorm';
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { UsersEntity } from '../../users/entities/users.entity.js';

@Entity('sessions')
@Index('sessions_user_idx', ['userId'])
export class SessionsEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
    nullable: false,
  })
  userId: string;

  @ManyToOne(() => UsersEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
  })
  user: Relation<UsersEntity>;

  @Column({
    name: 'token_hash',
    type: 'varchar',
    length: 64,
    nullable: false,
    unique: true,
  })
  tokenHash: string;

  @Column({
    name: 'expires_at',
    type: 'timestamptz',
    nullable: false,
  })
  expiresAt: Date;

  @Column({
    name: 'revoked_at',
    type: 'timestamptz',
    nullable: true,
  })
  revokedAt: Date | null;

  @Column({ name: 'push_subscription', type: 'jsonb', nullable: true })
  pushSubscription: PushSubscription | null;

  @Column({ name: 'push_sent_on', type: 'date', nullable: true })
  pushSentOn: string | null;
}
