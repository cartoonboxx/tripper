import { Transform } from 'class-transformer';
import { IsLatitude, IsLongitude, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreatePlaceDto {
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
