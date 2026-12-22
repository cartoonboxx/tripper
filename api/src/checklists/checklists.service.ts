import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, In, IsNull, MoreThan } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { isUUID } from 'class-validator';
import { ChecklistEntity } from './entities/checklist.entity.js';
import { ChecklistItemsEntity } from './entities/checklist-item.entity.js';
import { TripMembersEntity } from '../trips/entities/trip-member.entity.js';
import {
  ChecklistTitleDto,
  CopyChecklistDto,
  CreateChecklistDto,
  GetChecklistsQueryDto,
  ReorderChecklistItemsDto,
  UpdateChecklistItemDto,
} from './dto/create-checklist.dto.js';
import { UpdateChecklistDto } from './dto/update-checklist.dto.js';
import { DEFAULT_CHECKLISTS } from './data/default-checklists.js';

@Injectable()
export class ChecklistsService {
  constructor(private readonly dataSource: DataSource) {}

  private checklistData(checklist: ChecklistEntity, items: ChecklistItemsEntity[]) {
    return {
      id: checklist.id,
      ownerId: checklist.ownerId,
      tripId: checklist.tripId,
      title: checklist.title,
      items,
    };
  }

  private async owned(manager: EntityManager, userId: string, id: string, lock = false) {
    const checklist = await manager.findOne(ChecklistEntity, {
      where: { id, ownerId: userId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!checklist) throw new NotFoundException('Чек-лист не найден');
    return checklist;
  }

  private async tripAccess(
    manager: EntityManager,
    userId: string,
    tripId: string,
    organizer = false,
  ) {
    const member = await manager.findOne(TripMembersEntity, {
      where: { tripId, userId },
      lock: { mode: 'pessimistic_read' },
    });
    if (!member) throw new NotFoundException('Поездка не найдена');
    if (organizer && member.role !== 'organizer')
      throw new ForbiddenException('Требуется роль организатора');
  }

  private items(manager: EntityManager, checklistId: string) {
    return manager.find(ChecklistItemsEntity, {
      where: { checklistId },
      order: { position: 'ASC' },
    });
  }

  async findAll(userId: string, query: GetChecklistsQueryDto) {
    let cursor: string | undefined;
    if (query.cursor !== undefined) {
      try {
        if (!/^[A-Za-z0-9_-]+$/.test(query.cursor)) throw new Error();
        const parsed = JSON.parse(
          Buffer.from(query.cursor, 'base64url').toString('utf8'),
        ) as Record<string, unknown>;
        if (
          typeof parsed.id !== 'string' ||
          !isUUID(parsed.id) ||
          parsed.tripId !== (query.tripId ?? null)
        )
          throw new Error();
        cursor = parsed.id;
      } catch {
        throw new UnprocessableEntityException('Некорректный курсор');
      }
    }
    const limit = query.limit ?? 50;
    const manager = this.dataSource.manager;
    const rows = await manager.find(ChecklistEntity, {
      where: {
        ownerId: userId,
        tripId: query.tripId ?? IsNull(),
        ...(cursor ? { id: MoreThan(cursor) } : {}),
      },
      order: { id: 'ASC' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const items = page.length
      ? await manager.find(ChecklistItemsEntity, {
          where: { checklistId: In(page.map((row) => row.id)) },
          order: { position: 'ASC' },
        })
      : [];
    return {
      data: page.map((row) =>
        this.checklistData(
          row,
          items.filter((item) => item.checklistId === row.id),
        ),
      ),
      meta: {
        nextCursor:
          rows.length > limit
            ? Buffer.from(
                JSON.stringify({ id: page[page.length - 1].id, tripId: query.tripId ?? null }),
              ).toString('base64url')
            : null,
      },
    };
  }

  async create(userId: string, dto: CreateChecklistDto) {
    return this.dataSource.transaction(async (manager) => {
      if (dto.tripId) await this.tripAccess(manager, userId, dto.tripId);
      if (dto.clientId) {
        const previous = await manager.findOneBy(ChecklistEntity, {
          id: dto.clientId,
          ownerId: userId,
        });
        if (previous)
          return { data: this.checklistData(previous, await this.items(manager, previous.id)) };
        const checklist = manager.create(ChecklistEntity, {
          id: dto.clientId,
          ownerId: userId,
          title: dto.title,
          tripId: dto.tripId ?? null,
        });
        await manager.insert(ChecklistEntity, checklist);
        return { data: this.checklistData(checklist, []) };
      }
      const checklist = await manager.save(
        ChecklistEntity,
        manager.create(ChecklistEntity, {
          ownerId: userId,
          title: dto.title,
          tripId: dto.tripId ?? null,
        }),
      );
      return { data: this.checklistData(checklist, []) };
    });
  }

  async findOne(userId: string, id: string) {
    const manager = this.dataSource.manager;
    const checklist = await this.owned(manager, userId, id);
    return { data: this.checklistData(checklist, await this.items(manager, id)) };
  }

  async update(userId: string, id: string, dto: UpdateChecklistDto) {
    return this.dataSource.transaction(async (manager) => {
      const checklist = await this.owned(manager, userId, id, true);
      checklist.title = dto.title;
      const saved = await manager.save(ChecklistEntity, checklist);
      return { data: this.checklistData(saved, await this.items(manager, id)) };
    });
  }

  async remove(userId: string, id: string) {
    const result = await this.dataSource.manager.delete(ChecklistEntity, { id, ownerId: userId });
    if (!result.affected) throw new NotFoundException('Чек-лист не найден');
  }

  async copy(userId: string, id: string, dto: CopyChecklistDto) {
    return this.dataSource.transaction(async (manager) => {
      const source = await this.owned(manager, userId, id, true);
      if (source.tripId !== null)
        throw new UnprocessableEntityException(
          'Можно копировать только список из общей библиотеки',
        );
      await this.tripAccess(manager, userId, dto.tripId, true);
      const checklist = await manager.save(
        ChecklistEntity,
        manager.create(ChecklistEntity, {
          ownerId: userId,
          tripId: dto.tripId,
          title: source.title,
        }),
      );
      const originals = await this.items(manager, id);
      const items = originals.length
        ? await manager.save(
            ChecklistItemsEntity,
            originals.map((item, position) =>
              manager.create(ChecklistItemsEntity, {
                checklistId: checklist.id,
                title: item.title,
                checked: false,
                position,
              }),
            ),
          )
        : [];
      return { data: this.checklistData(checklist, items) };
    });
  }

  async createItem(userId: string, id: string, dto: ChecklistTitleDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.owned(manager, userId, id, true);
      const items = await this.items(manager, id);
      const position = items.length ? items[items.length - 1].position + 1 : 0;
      if (dto.clientId) {
        const previous = items.find((item) => item.id === dto.clientId);
        if (previous) return { data: previous };
        const item = manager.create(ChecklistItemsEntity, {
          id: dto.clientId,
          checklistId: id,
          title: dto.title,
          checked: false,
          position,
        });
        await manager.insert(ChecklistItemsEntity, item);
        return { data: item };
      }
      return {
        data: await manager.save(
          ChecklistItemsEntity,
          manager.create(ChecklistItemsEntity, {
            checklistId: id,
            title: dto.title,
            checked: false,
            position,
          }),
        ),
      };
    });
  }

  async updateItem(userId: string, id: string, itemId: string, dto: UpdateChecklistItemDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.owned(manager, userId, id, true);
      const item = await manager.findOne(ChecklistItemsEntity, {
        where: { id: itemId, checklistId: id },
      });
      if (!item) throw new NotFoundException('Пункт не найден');
      if (dto.title !== undefined) item.title = dto.title;
      if (dto.checked !== undefined) item.checked = dto.checked;
      return { data: await manager.save(ChecklistItemsEntity, item) };
    });
  }

  async removeItem(userId: string, id: string, itemId: string) {
    return this.dataSource.transaction(async (manager) => {
      await this.owned(manager, userId, id, true);
      const result = await manager.delete(ChecklistItemsEntity, { id: itemId, checklistId: id });
      if (!result.affected) throw new NotFoundException('Пункт не найден');
      const items = await this.items(manager, id);
      for (const [position, item] of items.entries()) {
        await manager.update(ChecklistItemsEntity, { id: item.id, checklistId: id }, { position });
      }
    });
  }

  async reorderItems(userId: string, id: string, dto: ReorderChecklistItemsDto) {
    return this.dataSource.transaction(async (manager) => {
      const checklist = await this.owned(manager, userId, id, true);
      const items = await this.items(manager, id);
      const byId = new Map(items.map((item) => [item.id, item]));
      if (
        dto.itemIds.length !== items.length ||
        new Set(dto.itemIds).size !== items.length ||
        dto.itemIds.some((itemId) => !byId.has(itemId))
      ) {
        throw new UnprocessableEntityException('Укажите все пункты списка без повторений');
      }
      const ordered = [];
      for (const [position, itemId] of dto.itemIds.entries()) {
        await manager.update(ChecklistItemsEntity, { id: itemId, checklistId: id }, { position });
        const item = byId.get(itemId)!;
        item.position = position;
        ordered.push(item);
      }
      return { data: this.checklistData(checklist, ordered) };
    });
  }

  async createDefaults(manager: EntityManager, userId: string) {
    const repoChecklist = manager.getRepository(ChecklistEntity);
    const repoItemsChecklist = manager.getRepository(ChecklistItemsEntity);

    for (const item of DEFAULT_CHECKLISTS) {
      const checklist = repoChecklist.create({
        title: item.title,
        ownerId: userId,
        tripId: null,
      });

      await repoChecklist.save(checklist);

      const items = item.items.map((title, position) => {
        return repoItemsChecklist.create({
          checklistId: checklist.id,
          title,
          checked: false,
          position,
        });
      });

      await repoItemsChecklist.save(items);
    }
  }
}
