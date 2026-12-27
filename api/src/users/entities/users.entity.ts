import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('users')
@Check('users_email_normalized', '"email" = lower(btrim("email"))')
@Check('users_avatar_color_format', '"avatar_color" ~ \'^#[0-9A-Fa-f]{6}$\'')
export class UsersEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'varchar',
    length: 160,
  })
  name!: string;

  @Index('users_email_unique', {
    unique: true,
  })
  @Column({
    type: 'varchar',
    length: 254,
  })
  email!: string;

  @Column({
    name: 'password_hash',
    type: 'text',
    select: false,
  })
  passwordHash!: string;

  @Column({
    name: 'avatar_color',
    type: 'varchar',
    length: 7,
    default: '#376B59',
  })
  avatarColor!: string;

  @Column({
    name: 'hidden_category_ids',
    type: 'uuid',
    array: true,
    default: '{}',
    select: false,
  })
  hiddenCategoryIds!: string[];

  @BeforeInsert()
  @BeforeUpdate()
  normalizeEmail() {
    if (typeof this.email === 'string') this.email = this.email.trim().toLowerCase();
  }
}
