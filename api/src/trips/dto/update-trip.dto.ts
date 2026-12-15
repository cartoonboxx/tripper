import { IsBoolean, ValidateIf } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { BaseTripDto } from './base-trip-dto.dto.js';

export class UpdateTripDto extends PartialType(BaseTripDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}
