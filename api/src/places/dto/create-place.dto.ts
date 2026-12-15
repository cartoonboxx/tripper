import { Transform } from 'class-transformer';
import {
  IsLatitude,
  IsLongitude,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreatePlaceDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(2048)
  photo?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsUUID()
  categoryId!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(500)
  address!: string;

  @IsString()
  @IsLatitude()
  latitude!: string;

  @IsString()
  @IsLongitude()
  longitude!: string;

  @IsString()
  description!: string;
}
