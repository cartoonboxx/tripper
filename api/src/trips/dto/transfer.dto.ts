import { Type } from 'class-transformer';
import {
  Equals,
  IsArray,
  IsBoolean,
  IsObject,
  IsUUID,
  ValidateIf,
  ValidateNested,
  IsLatitude,
  IsLongitude,
} from 'class-validator';
import { OmitType } from '@nestjs/mapped-types';
import { CreateCategoryDto } from '../../categories/dto/create-category.dto.js';
import { CreatePlaceDto } from '../../places/dto/create-place.dto.js';
import {
  ChecklistTitleDto,
  CreateChecklistDto,
} from '../../checklists/dto/create-checklist.dto.js';
import { BaseTripDto } from './base-trip-dto.dto.js';
import { CreateTripEventDto } from './create-trip-event.dto.js';
import { CreateTripExpenseDto } from './trip-expense.dto.js';

class CategoryDto extends CreateCategoryDto {
  @IsUUID() id!: string;
}

class PlaceDto extends OmitType(CreatePlaceDto, ['categoryId', 'latitude', 'longitude']) {
  @IsUUID() id!: string;
  @ValidateIf((_, value) => value !== null) @IsUUID() categoryId!: string | null;
  @ValidateIf((_, value) => value !== null) @IsLatitude() latitude!: string | null;
  @ValidateIf((_, value) => value !== null) @IsLongitude() longitude!: string | null;
}

class TripDto extends BaseTripDto {
  @IsUUID() id!: string;
  @IsBoolean() archived!: boolean;
}

class EventDto extends CreateTripEventDto {
  @IsUUID() id!: string;
  @IsUUID() tripId!: string;
}

class ExpenseDto extends CreateTripExpenseDto {
  @IsUUID() tripId!: string;
  @ValidateIf((_, value) => value !== null) @IsUUID() sourceEventId!: string | null;
}

class ItemDto extends ChecklistTitleDto {
  @IsBoolean() checked!: boolean;
}

class ChecklistDto extends CreateChecklistDto {
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}

export class TransferDto {
  @Equals('tripper') format!: 'tripper';
  @Equals(1) version!: 1;
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CategoryDto)
  categories!: CategoryDto[];
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PlaceDto)
  places!: PlaceDto[];
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TripDto)
  trips!: TripDto[];
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EventDto)
  events!: EventDto[];
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ExpenseDto)
  expenses!: ExpenseDto[];
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ChecklistDto)
  checklists!: ChecklistDto[];
}
