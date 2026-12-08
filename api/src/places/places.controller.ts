import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseIntPipe,
  Req,
} from '@nestjs/common';
import { PlacesService } from './places.service.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';

@Controller('places')
export class PlacesController {
  constructor(private readonly placesService: PlacesService) {}

  @Get()
  async getPlaces(
    @Req() req: AuthenticatedRequest,
    @Query('search') search: string,
    @Query('categoryId') categoryId: string,
    @Query('limit', ParseIntPipe) limit: number,
    @Query('cursor') cursor: string,
  ) {
    return this.placesService.getPlaces(req.user.id, search, categoryId, limit, cursor);
  }
}
