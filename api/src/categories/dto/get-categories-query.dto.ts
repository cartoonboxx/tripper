import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import type { CategoryDomain } from '../entities/category.entity.js';

export class GetCategoriesQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['places', 'expenses'])
  domain?: CategoryDomain;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(1024)
  cursor?: string;
}
