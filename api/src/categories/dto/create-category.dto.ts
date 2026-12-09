import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { CategoryDomain } from '../entities/category.entity.js';

export class CreateCategoryDto {
  @IsIn(['places', 'expenses'])
  domain!: CategoryDomain;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}
