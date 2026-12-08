import { PartialType } from '@nestjs/mapped-types';
import { CreateTripEventDto } from './create-trip-event.dto.js';

export class UpdateTripEventDto extends PartialType(CreateTripEventDto, {
  skipNullProperties: false,
}) {}
