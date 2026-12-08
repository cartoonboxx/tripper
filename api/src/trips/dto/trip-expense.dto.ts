import { Transform } from 'class-transformer';
import {
  Equals,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { TripPaginationDto } from './trip-pagination.dto.js';

export class ExpenseCategoryQueryDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}

export class TripExpensesQueryDto extends TripPaginationDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}

export class CreateTripExpenseDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @IsString()
  @Matches(/^(?=.*[1-9])(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/)
  amount!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Equals('RUB')
  currency?: 'RUB';
}

export class UpdateTripExpenseDto extends PartialType(CreateTripExpenseDto, {
  skipNullProperties: false,
}) {}
