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
import { UsersEntity } from '../../users/entities/users.entity.js';

export type CategoryDomain = 'places' | 'expenses';

@Entity('categories')
@Unique('categories_id_domain_unique', ['id', 'domain'])
@Check('categories_domain', `"domain" IN ('places', 'expenses')`)
@Check('categories_name_not_empty', `length(btrim("name")) > 0`)
@Index('categories_system_unique', ['domain', 'normalizedName'], {
  unique: true,
  where: '"owner_id" IS NULL',
})
@Index('categories_owner_unique', ['ownerId', 'domain', 'normalizedName'], {
  unique: true,
  where: '"owner_id" IS NOT NULL',
})
export class CategoriesEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'owner_id',
    type: 'uuid',
    nullable: true,
  })
  ownerId!: string | null;

  @ManyToOne(() => UsersEntity, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'owner_id',
  })
  owner!: Relation<UsersEntity> | null;

  @Column({
    type: 'varchar',
    length: 16,
  })
  domain!: CategoryDomain;

  @Column({
    type: 'varchar',
    length: 80,
  })
  name!: string;

  @Column({
    name: 'normalized_name',
    type: 'text',
    asExpression: 'lower(btrim("name"))',
    generatedType: 'STORED',
    select: false,
  })
  normalizedName!: string;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
  })
  isActive!: boolean;
}
