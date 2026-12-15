import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { isDateString, isUUID } from 'class-validator';
import type { EntityManager } from 'typeorm';
import type { TripMemberRole } from './entities/trip-member.entity.js';
import { CategoriesEntity } from '../categories/entities/category.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { TripsEntity } from './entities/trips.entity.js';
import { PlacesEntity } from '../places/entities/place.entity.js';

export function decodeCursor(value: string): { startDate: string; id: string } {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 512) throw new Error();
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) throw new Error();
    const { startDate, id } = parsed as Record<string, unknown>;
    if (
      typeof startDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !isDateString(startDate, { strict: true }) ||
      typeof id !== 'string' ||
      !isUUID(id)
    )
      throw new Error();
    return { startDate, id };
  } catch {
    throw new UnprocessableEntityException('Некорректный курсор');
  }
}

export function decodeEventsCursor(value: string, tripId: string, day?: string) {
  try {
    if (value.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) throw new Error();
    const cursor = parsed as Record<string, unknown>;
    const { startDate, startTime, id } = cursor;
    if (
      cursor.tripId !== tripId ||
      cursor.day !== (day ?? null) ||
      typeof startDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !isDateString(startDate, { strict: true }) ||
      typeof startTime !== 'string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(startTime) ||
      typeof id !== 'string' ||
      !isUUID(id)
    )
      throw new Error();
    return { startDate, startTime, id };
  } catch {
    throw new UnprocessableEntityException('Некорректный курсор событий');
  }
}

export async function editableEvent(
  manager: EntityManager,
  userId: string,
  tripId: string,
  eventId: string,
) {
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
    throw new ForbiddenException('Изменять события может только организатор');
  }
  const event = await manager.findOne(PlanEventsEntity, {
    where: { id: eventId, tripId },
    lock: { mode: 'pessimistic_write' },
  });
  if (!event) throw new NotFoundException('Событие не найдено');
  return { trip, event };
}

export function validateEventRange(
  event: Pick<PlanEventsEntity, 'startDate' | 'startTime' | 'endDate' | 'endTime'>,
  trip: TripsEntity,
) {
  const timeValue = (time: string) => {
    const [hours, minutes, seconds = '0'] = time.split(':');
    return (
      Number(hours) * 3600000000 +
      Number(minutes) * 60000000 +
      Math.round(Number(seconds) * 1000000)
    );
  };
  if (
    event.endDate < event.startDate ||
    (event.endDate === event.startDate && timeValue(event.endTime) <= timeValue(event.startTime))
  ) {
    throw new UnprocessableEntityException('Окончание события должно быть позже начала');
  }
  if (event.startDate < trip.startDate || event.endDate > trip.endDate) {
    throw new UnprocessableEntityException('Даты события должны быть в пределах поездки');
  }
}

export async function eventPlace(
  manager: EntityManager,
  userId: string,
  tripId: string,
  placeId: string,
) {
  const place = await manager.findOne(PlacesEntity, {
    where: { id: placeId },
    lock: { mode: 'pessimistic_read' },
  });
  if (!place) throw new NotFoundException('Место не найдено');
  if (place.ownerId !== userId) {
    const sharedEvent = await manager.findOne(PlanEventsEntity, { where: { tripId, placeId } });
    if (!sharedEvent) throw new NotFoundException('Место не найдено');
  }
  return place;
}

export function validateEventDay(day: string, trip: TripsEntity) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isDateString(day, { strict: true })) {
    throw new UnprocessableEntityException('Некорректная дата дня');
  }
  if (day < trip.startDate || day > trip.endDate) {
    throw new UnprocessableEntityException('День должен быть в пределах поездки');
  }
}

export function reorderDayEvents(events: PlanEventsEntity[], eventIds: string[]) {
  const byId = new Map(events.map((event) => [event.id, event]));
  if (
    eventIds.length !== events.length ||
    new Set(eventIds).size !== eventIds.length ||
    eventIds.some((id) => !byId.has(id))
  ) {
    throw new ConflictException(
      'Передайте все события выбранного дня без повторов. Обновите список событий',
    );
  }
  const slots = events.map(({ startDate, startTime, endDate, endTime }) => ({
    startDate,
    startTime,
    endDate,
    endTime,
  }));
  const ordered = eventIds.map((id, index) => Object.assign(byId.get(id)!, slots[index]));
  // Equal starts are ordered by id in GET; avoid claiming an order that cannot be persisted.
  const sorted = [...ordered].sort(
    (a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id),
  );
  if (sorted.some((event, index) => event.id !== eventIds[index])) {
    throw new ConflictException('Для такого порядка задайте событиям разное время начала');
  }
  return ordered;
}

export async function tripAccess(
  manager: EntityManager,
  userId: string,
  tripId: string,
  write = false,
) {
  const lock = write ? { mode: 'pessimistic_write' as const } : undefined;
  const trip = await manager.findOne(TripsEntity, { where: { id: tripId }, lock });
  const member = await manager.findOne(TripMembersEntity, { where: { tripId, userId }, lock });
  if (!trip || !member) throw new NotFoundException('Поездка не найдена');
  if (write && member.role !== 'organizer') {
    throw new ForbiddenException('Действие доступно только организатору');
  }
  return { trip, member };
}

export function moneyCents(value: string): bigint {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value))
    throw new UnprocessableEntityException('Некорректная сумма');
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function formatMoney(cents: bigint): string {
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

export function idCursor(value: string | undefined, scope: string): string | undefined {
  if (value === undefined) return undefined;
  try {
    if (value.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) throw new Error();
    const cursor = parsed as Record<string, unknown>;
    if (cursor.scope !== scope || typeof cursor.id !== 'string' || !isUUID(cursor.id))
      throw new Error();
    return cursor.id;
  } catch {
    throw new UnprocessableEntityException('Некорректный курсор');
  }
}

export function nextIdCursor(id: string, scope: string): string {
  return Buffer.from(JSON.stringify({ id, scope })).toString('base64url');
}

export function tripData(trip: TripsEntity, role: TripMemberRole) {
  return {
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
  };
}

export async function expenseCategory(manager: EntityManager, userId: string, id: string) {
  const category = await manager.findOne(CategoriesEntity, {
    where: { id, domain: 'expenses', isActive: true },
    lock: { mode: 'pessimistic_read' },
  });
  if (!category || (category.ownerId !== null && category.ownerId !== userId))
    throw new NotFoundException('Категория не найдена');
}

export function expenseData(expense: {
  id: string;
  tripId: string;
  title: string;
  categoryId: string | null;
  amount: string;
  currency: 'RUB';
}) {
  return {
    id: expense.id,
    tripId: expense.tripId,
    title: expense.title,
    categoryId: expense.categoryId,
    amount: expense.amount,
    currency: expense.currency,
  };
}
