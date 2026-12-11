import { SessionGuard } from '../sessions/session.guard.js';
import {
  Controller,
  UseGuards,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  ParseUUIDPipe,
  Req,
  Patch,
  Delete,
  HttpCode,
} from '@nestjs/common';
import { PlacesService } from './places.service.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { CreatePlaceDto } from './dto/create-place.dto.js';
import { UpdatePlaceDto } from './dto/update-place.dto.js';

@Controller('places')
@UseGuards(SessionGuard)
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

  @Post()
  async createPlace(@Req() request: AuthenticatedRequest, @Body() dto: CreatePlaceDto) {
    return this.placesService.createPlace(request.user.id, dto);
  }

  @Get(':id')
  async getPlaceById(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.placesService.getPlaceById(request.user.id, id);
  }

  @Patch(':placeId')
  async updatePlace(
    @Req() request: AuthenticatedRequest,
    @Param('placeId', ParseUUIDPipe) placeId: string,
    @Body() dto: UpdatePlaceDto,
  ) {
    return this.placesService.updatePlace(request.user.id, placeId, dto);
  }

  @Delete(':placeId')
  @HttpCode(204)
  async deletePlace(
    @Req() request: AuthenticatedRequest,
    @Param('placeId', ParseUUIDPipe) placeId: string,
  ) {
    await this.placesService.deletePlace(request.user.id, placeId);
  }
}
