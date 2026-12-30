import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { requireActiveCategory } from '../categories/category-access.js';
import { ExpensesEntity } from './entities/expense.entity.js';
import {
  CreateTripExpenseDto,
  UpdateTripExpenseDto,
  TripExpensesQueryDto,
  ExpenseCategoryQueryDto,
} from './dto/trip-expense.dto.js';
import {
  tripAccess,
  idCursor,
  nextIdCursor,
  moneyCents,
  formatMoney,
  expenseData,
} from './utils.js';

@Injectable()
export class TripExpensesService {
  constructor(private readonly dataSource: DataSource) {}

  async list(userId: string, tripId: string, query: TripExpensesQueryDto) {
    await tripAccess(this.dataSource.manager, userId, tripId);
    const scope = `expenses:${tripId}:${query.categoryId ?? ''}`;
    const cursor = idCursor(query.cursor, scope);
    const builder = this.dataSource
      .getRepository(ExpensesEntity)
      .createQueryBuilder('expense')
      .where('expense.tripId = :tripId', { tripId })
      .orderBy('expense.id', 'ASC');
    if (query.categoryId)
      builder.andWhere('expense.categoryId = :categoryId', { categoryId: query.categoryId });
    if (cursor) builder.andWhere('expense.id > :cursor', { cursor });
    const limit = query.limit ?? 50;
    const rows = await builder.take(limit + 1).getMany();
    const data = rows.slice(0, limit);
    return {
      data: data.map(expenseData),
      meta: { nextCursor: rows.length > limit ? nextIdCursor(data.at(-1)!.id, scope) : null },
    };
  }

  async summary(userId: string, tripId: string, query: ExpenseCategoryQueryDto) {
    await tripAccess(this.dataSource.manager, userId, tripId);
    const builder = this.dataSource
      .getRepository(ExpensesEntity)
      .createQueryBuilder('expense')
      .leftJoin('expense.category', 'category')
      .select('expense.categoryId', 'categoryId')
      .addSelect('category.name', 'name')
      .addSelect('SUM(expense.amount)::text', 'total')
      .addSelect('COUNT(*)::text', 'count')
      .where('expense.tripId = :tripId', { tripId })
      .groupBy('expense.categoryId')
      .addGroupBy('category.name')
      .orderBy('expense.categoryId', 'ASC');
    if (query.categoryId)
      builder.andWhere('expense.categoryId = :categoryId', { categoryId: query.categoryId });
    const groups = await builder.getRawMany<{
      categoryId: string | null;
      name: string | null;
      total: string;
      count: string;
    }>();
    return {
      data: {
        total: formatMoney(groups.reduce((sum, group) => sum + moneyCents(group.total), 0n)),
        count: groups.reduce((sum, group) => sum + Number(group.count), 0),
        currency: 'RUB',
        byCategory: groups.map((group) => ({
          categoryId: group.categoryId,
          name: group.name ?? 'Без категории',
          total: formatMoney(moneyCents(group.total)),
        })),
      },
    };
  }

  async create(userId: string, tripId: string, dto: CreateTripExpenseDto) {
    return this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      if (dto.categoryId) await requireActiveCategory(manager, userId, dto.categoryId, 'expenses');
      const expense = manager.create(ExpensesEntity, {
        tripId,
        title: dto.title,
        categoryId: dto.categoryId ?? null,
        amount: formatMoney(moneyCents(dto.amount)),
        currency: 'RUB',
      });
      return { data: expenseData(await manager.save(expense)) };
    });
  }

  async update(userId: string, tripId: string, expenseId: string, dto: UpdateTripExpenseDto) {
    return this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const expense = await manager.findOne(ExpensesEntity, {
        where: { id: expenseId, tripId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!expense) throw new NotFoundException('Расход не найден');
      if (dto.categoryId !== undefined) {
        if (dto.categoryId && dto.categoryId !== expense.categoryId)
          await requireActiveCategory(manager, userId, dto.categoryId, 'expenses');
        expense.categoryId = dto.categoryId;
      }
      if (dto.title !== undefined) expense.title = dto.title;
      if (dto.amount !== undefined) expense.amount = formatMoney(moneyCents(dto.amount));
      return { data: expenseData(await manager.save(expense)) };
    });
  }

  async delete(userId: string, tripId: string, expenseId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const result = await manager.delete(ExpensesEntity, { id: expenseId, tripId });
      if (!result.affected) throw new NotFoundException('Расход не найден');
    });
  }
}
