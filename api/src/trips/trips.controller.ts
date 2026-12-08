import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TripsService } from './trips.service.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { CreateTripEventDto } from './dto/create-trip-event.dto.js';
import { GetTripEventsQueryDto } from './dto/get-trip-events-query.dto.js';
import { GetTripsQueryDto } from './dto/get-trips-query-dto.dto.js';
import { BaseTripDto } from './dto/base-trip-dto.dto.js';
import { UpdateTripEventDto } from './dto/update-trip-event.dto.js';
import { ReorderTripEventsDto } from './dto/reorder-trip-events.dto.js';
import { UpdateTripDto } from './dto/update-trip.dto.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';

@Controller('trips')
@UseGuards(SessionGuard)
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  async getTrips(@Req() request: AuthenticatedRequest, @Query() query: GetTripsQueryDto) {
    return this.tripsService.getTrips(request.user.id, query);
  }

  @Post()
  @UseGuards(CsrfGuard)
  async createTrip(@Req() request: AuthenticatedRequest, @Body() dto: BaseTripDto) {
    return this.tripsService.createTrip(request.user.id, dto);
  }

  @Get(':id')
  async getTripById(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.tripsService.getTripById(request.user.id, id);
  }

  @Patch(':id')
  @UseGuards(CsrfGuard)
  async updateTrip(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.tripsService.updateTrip(request.user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async deleteTrip(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.tripsService.deleteTrip(request.user.id, id);
  }

  @Get(':id/events')
  async getTripEvents(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: GetTripEventsQueryDto,
  ) {
    return this.tripsService.getTripEvents(request.user.id, id, query);
  }
  @Post(':id/events')
  @UseGuards(CsrfGuard)
  async createTripEvent(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTripEventDto,
  ) {
    return this.tripsService.createTripEvent(request.user.id, id, dto);
  }
  @Get(':id/events/:eventId')
  async getTripEventById(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('eventId', new ParseUUIDPipe()) eventId: string,
  ) {
    return this.tripsService.getTripEventById(request.user.id, id, eventId);
  }

  @Patch(':id/events/:eventId')
  @UseGuards(CsrfGuard)
  async updateTripEvent(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('eventId', new ParseUUIDPipe()) eventId: string,
    @Body() dto: UpdateTripEventDto,
  ) {
    return this.tripsService.updateTripEvent(request.user.id, id, eventId, dto);
  }

  @Delete(':id/events/:eventId')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async deleteTripEvent(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('eventId', new ParseUUIDPipe()) eventId: string,
  ) {
    await this.tripsService.deleteTripEvent(request.user.id, id, eventId);
  }
  @Put(':id/days/:day/event-order')
  @UseGuards(CsrfGuard)
  async reorderTripEvents(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('day') day: string,
    @Body() dto: ReorderTripEventsDto,
  ) {
    return this.tripsService.reorderTripEvents(request.user.id, id, day, dto);
  }
}
