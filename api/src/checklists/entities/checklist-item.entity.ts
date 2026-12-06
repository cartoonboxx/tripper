import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ChecklistEntity } from './checklist.entity.js';

@Entity('checklist_items')
@Check('checklist_items_position_nonnegative', '"position" >= 0')
@Unique('checklist_items_position_unique', ['checklistId', 'position'], {
  deferrable: 'INITIALLY DEFERRED',
})
export class ChecklistItemsEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'checklist_id',
    type: 'uuid',
  })
  checklistId!: string;

  @ManyToOne(() => ChecklistEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'checklist_id',
  })
  checklist!: Relation<ChecklistEntity>;

  @Column({
    type: 'varchar',
    length: 160,
  })
  title!: string;

  @Column({
    type: 'boolean',
    default: false,
  })
  checked!: boolean;

  @Column({
    type: 'integer',
  })
  position!: number;
}
