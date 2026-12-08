import { PartialType } from '@nestjs/mapped-types';
import { BaseTripDto } from './base-trip-dto.dto.js';

export class UpdateTripDto extends PartialType(BaseTripDto, {
  skipNullProperties: false,
}) {}
