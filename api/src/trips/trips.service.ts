import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ReorderTripEventsDto } from './dto/reorder-trip-events.dto.js';
import { GetTripsQueryDto } from './dto/get-trips-query-dto.dto.js';
import { DataSource } from 'typeorm';
import { UpdateTripEventDto } from './dto/update-trip-event.dto.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { BaseTripDto } from './dto/base-trip-dto.dto.js';
import { UpdateTripDto } from './dto/update-trip.dto.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { GetTripEventsQueryDto } from './dto/get-trip-events-query.dto.js';
import { CreateTripEventDto } from './dto/create-trip-event.dto.js';
import { TripsEntity } from './entities/trips.entity.js';
import {
  decodeCursor,
  decodeEventsCursor,
  editableEvent,
  validateEventRange,
  eventPlace,
  validateEventDay,
  reorderDayEvents,
  tripData,
} from './utils.js';

@Injectable()
export class TripsService {
  constructor(private readonly dataSource: DataSource) {}

  async getTrips(userId: string, query: GetTripsQueryDto) {
    const builder = this.dataSource
      .getRepository(TripMembersEntity)
      .createQueryBuilder('member')
      .innerJoinAndSelect('member.trip', 'trip')
      .where('member.userId = :userId', { userId })
      .orderBy('trip.startDate', 'ASC')
      .addOrderBy('trip.id', 'ASC');

    if (query.search) {
      builder.andWhere('trip.name ILIKE :search', { search: `%${query.search}%` });
    }

    if (query.status === 'upcoming') {
      builder.andWhere('trip.startDate > CURRENT_DATE');
    } else if (query.status === 'active') {
      builder.andWhere('trip.startDate <= CURRENT_DATE AND trip.endDate >= CURRENT_DATE');
    }

    if (query.cursor !== undefined) {
      const cursor = decodeCursor(query.cursor);
      builder.andWhere(
        '(trip.startDate > :cursorDate OR (trip.startDate = :cursorDate AND trip.id > :cursorId))',
        { cursorDate: cursor.startDate, cursorId: cursor.id },
      );
    }

    const limit = query.limit ?? 50;
    const members = await builder.take(limit + 1).getMany();
    const hasMore = members.length > limit;
    const page = members.slice(0, limit);
    const lastTrip = page.at(-1)?.trip;

    return {
      data: page.map(({ trip, role }) => ({
        id: trip.id,
        createdById: trip.createdById,
        name: trip.name,
        country: trip.country,
        startDate: trip.startDate,
        endDate: trip.endDate,
        notes: trip.notes,
        photo: trip.photo,
        archived: trip.archived,
        role,
      })),
      meta: {
        nextCursor:
          hasMore && lastTrip
            ? Buffer.from(
                JSON.stringify({ startDate: lastTrip.startDate, id: lastTrip.id }),
              ).toString('base64url')
            : null,
      },
    };
  }

  async createTrip(userId: string, dto: BaseTripDto) {
    const { name, country, startDate, endDate } = dto;
    if (endDate < startDate) {
      throw new UnprocessableEntityException('Дата окончания не может быть раньше даты начала');
    }

    const trip = await this.dataSource.transaction(async (manager) => {
      const savedTrip = await manager.save(
        manager.create(TripsEntity, {
          name,
          country,
          startDate,
          endDate,
          createdById: userId,
          notes: dto.notes ?? '',
          photo: dto.photo ?? '',
        }),
      );
      await manager.save(
        manager.create(TripMembersEntity, {
          tripId: savedTrip.id,
          userId,
          role: 'organizer',
        }),
      );
      return savedTrip;
    });

    return { data: tripData(trip, 'organizer') };
  }

  async getTripById(userId: string, id: string) {
    const repoTrip = this.dataSource.getRepository(TripMembersEntity);

    const member = await repoTrip.findOne({
      where: {
        tripId: id,
        userId,
      },
      relations: { trip: true },
    });

    if (!member) {
      throw new NotFoundException('Поездка не найдена');
    }

    return {
      data: tripData(member.trip, member.role),
    };
  }

  async updateTrip(userId: string, id: string, dto: UpdateTripDto) {
    return this.dataSource.transaction(async (manager) => {
      const trip = await manager.findOne(TripsEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      const member = await manager.findOne(TripMembersEntity, {
        where: { tripId: id, userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!trip || !member) {
        throw new NotFoundException('Поездка не найдена');
      }
      if (member.role !== 'organizer') {
        throw new ForbiddenException('Редактировать поездку может только организатор');
      }

      if (dto.archived !== undefined) trip.archived = dto.archived;
      if (dto.name !== undefined) trip.name = dto.name;
      if (dto.country !== undefined) trip.country = dto.country;
      if (dto.notes !== undefined) trip.notes = dto.notes;
      if (dto.photo !== undefined) trip.photo = dto.photo;
      if (dto.startDate !== undefined) trip.startDate = dto.startDate;
      if (dto.endDate !== undefined) trip.endDate = dto.endDate;

      if (trip.endDate < trip.startDate) {
        throw new UnprocessableEntityException('Дата окончания не может быть раньше даты начала');
      }

      const savedTrip = await manager.save(trip);
      return {
        data: {
          id: savedTrip.id,
          createdById: savedTrip.createdById,
          name: savedTrip.name,
          country: savedTrip.country,
          startDate: savedTrip.startDate,
          endDate: savedTrip.endDate,
          notes: savedTrip.notes,
          photo: savedTrip.photo,
          archived: savedTrip.archived,
          role: member.role,
        },
      };
    });
  }

  async deleteTrip(userId: string, id: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const trip = await manager.findOne(TripsEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      const member = await manager.findOne(TripMembersEntity, {
        where: { tripId: id, userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!trip || !member) {
        throw new NotFoundException('Поездка не найдена');
      }
      if (member.role !== 'organizer') {
        throw new ForbiddenException('Удалять поездку может только организатор');
      }

      await manager.delete(TripsEntity, id);
    });
  }

  async getTripEvents(userId: string, id: string, query: GetTripEventsQueryDto) {
    const member = await this.dataSource.getRepository(TripMembersEntity).findOne({
      where: { tripId: id, userId },
    });
    if (!member) throw new NotFoundException('Поездка не найдена');

    const builder = this.dataSource
      .getRepository(PlanEventsEntity)
      .createQueryBuilder('event')
      .where('event.tripId = :tripId', { tripId: id })
      .orderBy('event.startDate', 'ASC')
      .addOrderBy('event.startTime', 'ASC')
      .addOrderBy('event.id', 'ASC');

    if (query.day !== undefined) {
      builder.andWhere('event.startDate = :day', { day: query.day });
    }
    if (query.cursor !== undefined) {
      const cursor = decodeEventsCursor(query.cursor, id, query.day);
      builder.andWhere(
        '(event.startDate, event.startTime, event.id) > (:cursorDate, :cursorTime, :cursorId)',
        { cursorDate: cursor.startDate, cursorTime: cursor.startTime, cursorId: cursor.id },
      );
    }

    const limit = query.limit ?? 50;
    const events = await builder.take(limit + 1).getMany();
    const page = events.slice(0, limit);
    const last = page.at(-1);
    return {
      data: page.map((event) => ({
        id: event.id,
        tripId: event.tripId,
        title: event.title,
        placeId: event.placeId,
        placeLabelSnapshot: event.placeLabelSnapshot,
        startDate: event.startDate,
        startTime: event.startTime,
        endDate: event.endDate,
        endTime: event.endTime,
        description: event.description,
        photo: event.photo,
      })),
      meta: {
        nextCursor:
          events.length > limit && last
            ? Buffer.from(
                JSON.stringify({
                  tripId: id,
                  day: query.day ?? null,
                  startDate: last.startDate,
                  startTime: last.startTime,
                  id: last.id,
                }),
              ).toString('base64url')
            : null,
      },
    };
  }

  async createTripEvent(userId: string, id: string, dto: CreateTripEventDto) {
    return this.dataSource.transaction(async (manager) => {
      const trip = await manager.findOne(TripsEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      const member = await manager.findOne(TripMembersEntity, {
        where: { tripId: id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!trip || !member) throw new NotFoundException('Поездка не найдена');
      if (member.role !== 'organizer') {
        throw new ForbiddenException('Создавать события может только организатор');
      }

      validateEventRange(dto, trip);
      const place = dto.placeId == null ? null : await eventPlace(manager, userId, id, dto.placeId);

      const event = manager.create(PlanEventsEntity, {
        tripId: id,
        title: dto.title,
        placeId: place?.id ?? null,
        placeLabelSnapshot: place?.name ?? dto.placeLabelSnapshot ?? null,
        startDate: dto.startDate,
        startTime: dto.startTime,
        endDate: dto.endDate,
        endTime: dto.endTime,
        description: dto.description ?? '',
        photo: dto.photo ?? '',
      });
      return { data: await manager.save(event) };
    });
  }
  async getTripEventById(userId: string, tripId: string, eventId: string) {
    const member = await this.dataSource.getRepository(TripMembersEntity).findOne({
      where: { tripId, userId },
    });
    if (!member) throw new NotFoundException('Поездка не найдена');
    const event = await this.dataSource.getRepository(PlanEventsEntity).findOne({
      where: { id: eventId, tripId },
    });
    if (!event) throw new NotFoundException('Событие не найдено');
    return { data: event };
  }

  async updateTripEvent(userId: string, tripId: string, eventId: string, dto: UpdateTripEventDto) {
    return this.dataSource.transaction(async (manager) => {
      const { trip, event } = await editableEvent(manager, userId, tripId, eventId);
      for (const key of [
        'title',
        'startDate',
        'startTime',
        'endDate',
        'endTime',
        'description',
        'photo',
      ] as const) {
        if (dto[key] !== undefined) event[key] = dto[key];
      }
      validateEventRange(event, trip);

      if (dto.placeId !== undefined) {
        const place =
          dto.placeId === null ? null : await eventPlace(manager, userId, tripId, dto.placeId);
        event.placeId = place?.id ?? null;
        event.placeLabelSnapshot = place?.name ?? dto.placeLabelSnapshot ?? null;
      } else if (dto.placeLabelSnapshot !== undefined) {
        event.placeLabelSnapshot = dto.placeLabelSnapshot;
      }
      return { data: await manager.save(event) };
    });
  }

  async deleteTripEvent(userId: string, tripId: string, eventId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await editableEvent(manager, userId, tripId, eventId);
      await manager.delete(PlanEventsEntity, { id: eventId, tripId });
    });
  }
  async reorderTripEvents(userId: string, tripId: string, day: string, dto: ReorderTripEventsDto) {
    return this.dataSource.transaction(async (manager) => {
      // All event writes lock the trip first, including concurrent creates and deletes.
      const trip = await manager.findOne(TripsEntity, {
        where: { id: tripId },
        lock: { mode: 'pessimistic_write' },
      });
      const member = await manager.findOne(TripMembersEntity, {
        where: { tripId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!trip || !member) throw new NotFoundException('Поездка не найдена');
      if (member.role !== 'organizer') {
        throw new ForbiddenException('Переставлять события может только организатор');
      }
      validateEventDay(day, trip);
      const events = await manager
        .getRepository(PlanEventsEntity)
        .createQueryBuilder('event')
        .where('event.tripId = :tripId', { tripId })
        .andWhere('event.startDate = :day', { day })
        .orderBy('event.startTime', 'ASC')
        .addOrderBy('event.id', 'ASC')
        .setLock('pessimistic_write')
        .getMany();
      const ordered = reorderDayEvents(events, dto.eventIds);
      await manager.save(ordered);
      return { data: ordered, meta: { nextCursor: null } };
    });
  }
}
