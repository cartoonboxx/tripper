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
import { UsersEntity } from '../../users/entities/users.entity.js';
import { CategoriesEntity } from '../../categories/entities/category.entity.js';

@Entity('places')
@Check('places_category_domain', `"category_domain" = 'places'`)
@Check('places_latitude_range', '"latitude" BETWEEN -90 AND 90')
@Check('places_longitude_range', '"longitude" BETWEEN -180 AND 180')
@Check('places_coordinates_pair', '("latitude" IS NULL) = ("longitude" IS NULL)')
@Index('places_owner_category_idx', ['ownerId', 'categoryId'])
export class PlacesEntity {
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
    type: 'varchar',
    length: 160,
  })
  name!: string;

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
    default: 'places',
    select: false,
  })
  categoryDomain!: 'places';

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
    length: 500,
    default: '',
  })
  address!: string;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
  })
  latitude!: string | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 6,
    nullable: true,
  })
  longitude!: string | null;

  @Column({
    type: 'text',
    default: '',
  })
  description!: string;

  @Column({
    type: 'text',
    default: '',
  })
  photo!: string;
}
