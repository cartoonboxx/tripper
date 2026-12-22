import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class ChecklistTitleDto {
  @IsOptional()
  @IsUUID('4')
  clientId?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;
}

export class CreateChecklistDto extends ChecklistTitleDto {
  @IsOptional()
  @IsUUID()
  tripId?: string | null;
}

export class CopyChecklistDto {
  @IsUUID()
  tripId!: string;
}

export class UpdateChecklistItemDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  checked?: boolean;
}

export class ReorderChecklistItemsDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  itemIds!: string[];
}

export class GetChecklistsQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  tripId?: string;

  @ValidateIf((_object, value) => value !== undefined)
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
