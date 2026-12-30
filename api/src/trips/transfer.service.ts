import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { DataSource, In, IsNull } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { groupBy } from '../common/group-by.js';
import { CategoriesEntity } from '../categories/entities/category.entity.js';
import { ChecklistEntity } from '../checklists/entities/checklist.entity.js';
import { ChecklistItemsEntity } from '../checklists/entities/checklist-item.entity.js';
import { PlacesEntity } from '../places/entities/place.entity.js';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { ExpensesEntity } from './entities/expense.entity.js';
import { validateEventRange } from './utils.js';
import type { TransferDto } from './dto/transfer.dto.js';

function invalid(): never {
  throw new UnprocessableEntityException('Некорректные данные или связи в файле');
}

function resolveId(ids: Map<string, string>, id?: string | null) {
  if (id == null) return null;
  return ids.get(id) ?? invalid();
}

@Injectable()
export class TransferService {
  constructor(private readonly db: DataSource) {}

  exportData(ownerId: string) {
    return this.db.transaction('REPEATABLE READ', async (manager) => {
      const trips = await manager.find(TripsEntity, {
        where: { createdById: ownerId },
        select: {
          id: true,
          name: true,
          country: true,
          startDate: true,
          endDate: true,
          archived: true,
          notes: true,
          photo: true,
        },
      });
      const tripIds = new Set(trips.map((t) => t.id));
      const where = { tripId: In([...tripIds]) };
      const events = await manager.find(PlanEventsEntity, {
        where,
        select: {
          id: true,
          tripId: true,
          title: true,
          startDate: true,
          endDate: true,
          startTime: true,
          endTime: true,
          placeId: true,
          placeLabelSnapshot: true,
          description: true,
          photo: true,
        },
      });
      const expenses = await manager.find(ExpensesEntity, {
        where,
        select: { tripId: true, title: true, categoryId: true, amount: true, sourceEventId: true },
      });
      const places = await manager.find(PlacesEntity, {
        where: { ownerId },
        select: {
          id: true,
          name: true,
          address: true,
          categoryId: true,
          latitude: true,
          longitude: true,
          description: true,
          photo: true,
        },
      });
      const placeIds = new Set(places.map((p) => p.id));
      for (const event of events) {
        if (event.placeId && !placeIds.has(event.placeId)) event.placeId = null;
      }
      const used = new Set([...places, ...expenses].map((row) => row.categoryId));
      const rows = await manager.find(CategoriesEntity, {
        where: [{ ownerId }, { ownerId: IsNull() }],
      });
      const categories = rows
        .filter((c) => c.isActive && (c.ownerId || used.has(c.id)))
        .map(({ id, domain, name }) => ({ id, domain, name }));
      const ids = new Set(categories.map((c) => c.id));
      for (const row of [...places, ...expenses]) {
        if (row.categoryId && !ids.has(row.categoryId)) row.categoryId = null;
      }

      const lists = await manager.find(ChecklistEntity, { where: { ownerId } });
      const items = await manager.find(ChecklistItemsEntity, {
        where: { checklistId: In(lists.map((l) => l.id)) },
        order: { position: 'ASC' },
      });
      const grouped = groupBy(items, 'checklistId');
      const checklists = lists.map((list) => ({
        title: list.title,
        tripId: list.tripId && tripIds.has(list.tripId) ? list.tripId : null,
        items: (grouped.get(list.id) ?? []).map(({ title, checked }) => ({ title, checked })),
      }));
      return {
        data: {
          format: 'tripper',
          version: 1,
          trips,
          events,
          expenses,
          places,
          categories,
          checklists,
        } satisfies TransferDto,
      };
    });
  }

  importData(ownerId: string, data: TransferDto) {
    return this.db.transaction(async (manager) => {
      const categories = await this.importCategories(manager, ownerId, data.categories);
      const places = await this.importPlaces(manager, ownerId, data.places, categories.places);
      const trips = await this.importTrips(manager, ownerId, data.trips);
      const events = await this.importEvents(manager, data.events, trips, places);
      await this.importExpenses(manager, data.expenses, trips, events, categories.expenses);
      await this.importChecklists(manager, ownerId, data.checklists, trips);
      return {
        data: { trips: trips.size, places: places.size, checklists: data.checklists.length },
      };
    });
  }

  private async importCategories(
    manager: EntityManager,
    ownerId: string,
    rows: TransferDto['categories'],
  ) {
    const existing = await manager.find(CategoriesEntity, {
      where: [{ ownerId }, { ownerId: IsNull() }],
    });
    const byName = new Map<string, CategoriesEntity>();
    for (const category of existing) {
      const key = category.domain + ':' + category.name.trim().toLowerCase();
      if (!byName.has(key)) byName.set(key, category);
    }
    const categories = { places: new Map<string, string>(), expenses: new Map<string, string>() };
    const seen = new Set<string>();
    for (const row of rows) {
      if (seen.has(row.id)) invalid();
      seen.add(row.id);
      const key = row.domain + ':' + row.name.toLowerCase();
      let category = byName.get(key);
      if (!category) {
        category = await manager.save(
          manager.create(CategoriesEntity, { ownerId, name: row.name, domain: row.domain }),
        );
        byName.set(key, category);
      } else if (!category.isActive) {
        if (!category.ownerId) invalid();
        category.isActive = true;
        await manager.save(category);
      }
      categories[row.domain].set(row.id, category.id);
    }
    return categories;
  }

  private async importPlaces(
    manager: EntityManager,
    ownerId: string,
    rows: TransferDto['places'],
    categories: Map<string, string>,
  ) {
    const places = new Map<string, string>();
    for (const { id, categoryId, ...row } of rows) {
      if (places.has(id) || (row.latitude === null) !== (row.longitude === null)) invalid();
      const place = await manager.save(
        manager.create(PlacesEntity, {
          ...row,
          ownerId,
          categoryId: resolveId(categories, categoryId),
        }),
      );
      places.set(id, place.id);
    }
    return places;
  }

  private async importTrips(manager: EntityManager, ownerId: string, rows: TransferDto['trips']) {
    const trips = new Map<string, TripsEntity>();
    for (const { id, ...row } of rows) {
      if (trips.has(id) || row.endDate < row.startDate) invalid();
      const trip = await manager.save(
        manager.create(TripsEntity, { ...row, createdById: ownerId }),
      );
      await manager.insert(TripMembersEntity, {
        tripId: trip.id,
        userId: ownerId,
        role: 'organizer',
      });
      trips.set(id, trip);
    }
    return trips;
  }

  private async importEvents(
    manager: EntityManager,
    rows: TransferDto['events'],
    trips: Map<string, TripsEntity>,
    places: Map<string, string>,
  ) {
    const events = new Map<string, PlanEventsEntity>();
    for (const { id, tripId, placeId, ...row } of rows) {
      const trip = trips.get(tripId) ?? invalid();
      if (events.has(id)) invalid();
      validateEventRange(row, trip);
      const event = await manager.save(
        manager.create(PlanEventsEntity, {
          ...row,
          tripId: trip.id,
          placeId: resolveId(places, placeId),
        }),
      );
      events.set(id, event);
    }
    return events;
  }

  private async importExpenses(
    manager: EntityManager,
    rows: TransferDto['expenses'],
    trips: Map<string, TripsEntity>,
    events: Map<string, PlanEventsEntity>,
    categories: Map<string, string>,
  ) {
    const billed = new Set<string>();
    for (const { tripId, categoryId, sourceEventId, ...row } of rows) {
      const trip = trips.get(tripId) ?? invalid();
      let source = null;
      if (sourceEventId) {
        source = events.get(sourceEventId) ?? invalid();
        if (source.tripId !== trip.id || billed.has(source.id)) invalid();
        billed.add(source.id);
      }
      await manager.insert(ExpensesEntity, {
        ...row,
        tripId: trip.id,
        sourceEventId: source?.id ?? null,
        categoryId: resolveId(categories, categoryId),
      });
    }
  }

  private async importChecklists(
    manager: EntityManager,
    ownerId: string,
    rows: TransferDto['checklists'],
    trips: Map<string, TripsEntity>,
  ) {
    for (const { tripId, title, items } of rows) {
      const list = await manager.save(
        manager.create(ChecklistEntity, {
          ownerId,
          title,
          tripId: tripId ? (trips.get(tripId) ?? invalid()).id : null,
        }),
      );
      if (items.length)
        await manager.insert(
          ChecklistItemsEntity,
          items.map((item, position) => ({
            title: item.title,
            checked: item.checked,
            position,
            checklistId: list.id,
          })),
        );
    }
  }
}
