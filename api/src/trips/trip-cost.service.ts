import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { TripCostProvider } from './trip-cost.provider.js';
import type { CostInput } from './trip-cost.provider.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { DayCostEstimatesEntity } from './entities/day-cost-estimate.entity.js';
import { EventCostEstimatesEntity } from './entities/event-cost-estimate.entity.js';
import { ExpensesEntity } from './entities/expense.entity.js';
import { expenseData, tripAccess, validateEventDay, moneyCents, formatMoney } from './utils.js';

const calculationVersion = 'v9';
@Injectable()
export class TripCostService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly provider: TripCostProvider,
  ) {}

  async get(userId: string, tripId: string, day: string) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const snapshot = await this.snapshot(manager, userId, tripId, day);
      const estimate = await manager.findOne(DayCostEstimatesEntity, {
        where: { tripId, date: day },
      });
      if (!estimate) throw new NotFoundException('Оценка стоимости ещё не рассчитана');
      return this.response(manager, estimate, snapshot.hash);
    });
  }

  async calculate(userId: string, tripId: string, day: string) {
    // Do not hold database locks while waiting for the external provider.
    const initial = await this.dataSource.transaction(async (manager) =>
      this.snapshot(manager, userId, tripId, day, true),
    );
    const costs = await this.provider.estimate(initial.input);
    return this.dataSource.transaction(async (manager) => {
      const current = await this.snapshot(manager, userId, tripId, day, true);
      if (current.hash !== initial.hash)
        throw new ConflictException('План изменился во время расчёта. Повторите запрос');
      let estimate = await manager.findOne(DayCostEstimatesEntity, {
        where: { tripId, date: day },
      });
      if (!estimate) estimate = manager.create(DayCostEstimatesEntity, { tripId, date: day });
      Object.assign(estimate, {
        inputHash: current.hash,
        calculationVersion,
        providerModel: this.provider.model,
        currency: 'RUB',
        calculatedAt: new Date(),
      });
      estimate = await manager.save(estimate);
      await manager.delete(EventCostEstimatesEntity, { dayCostEstimateId: estimate.id });
      if (costs.length) {
        await manager.save(
          costs.map((cost) =>
            manager.create(EventCostEstimatesEntity, { dayCostEstimateId: estimate.id, ...cost }),
          ),
        );
      }
      return this.response(manager, estimate, current.hash);
    });
  }

  async saveExpenses(userId: string, tripId: string) {
    return this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const events = await manager.find(PlanEventsEntity, {
        where: { tripId },
        order: { startDate: 'ASC', startTime: 'ASC', id: 'ASC' },
      });
      const dates = [...new Set(events.map((event) => event.startDate))];
      const costs = new Map<string, string>();
      for (const date of dates) {
        const snapshot = await this.snapshot(manager, userId, tripId, date, true);
        const estimate = await manager.findOne(DayCostEstimatesEntity, {
          where: { tripId, date },
        });
        if (!estimate || estimate.inputHash !== snapshot.hash) {
          throw new ConflictException('Обновите расчёт всей поездки перед сохранением расходов');
        }
        const rows = await manager.find(EventCostEstimatesEntity, {
          where: { dayCostEstimateId: estimate.id },
        });
        if (
          rows.length !== snapshot.input.events.length ||
          snapshot.input.events.some((event) => !rows.some((cost) => cost.eventId === event.id))
        ) {
          throw new ConflictException('Расчёт неполный. Рассчитайте стоимость поездки заново');
        }
        for (const row of rows) costs.set(row.eventId, row.amount);
      }

      const existing = await manager.find(ExpensesEntity, { where: { tripId } });
      const imported = new Map(
        existing
          .filter((expense) => expense.sourceEventId)
          .map((expense) => [expense.sourceEventId, expense]),
      );
      const data: ExpensesEntity[] = [];
      let created = 0;
      let skipped = 0;
      for (const event of events) {
        const amount = costs.get(event.id);
        const expense = imported.get(event.id);
        if (expense) {
          data.push(expense);
          skipped += 1;
          continue;
        }
        if (!amount || moneyCents(amount) <= 0n) continue;
        data.push(
          await manager.save(
            manager.create(ExpensesEntity, {
              tripId,
              sourceEventId: event.id,
              title: event.title,
              categoryId: null,
              amount: formatMoney(moneyCents(amount)),
              currency: 'RUB',
            }),
          ),
        );
        created += 1;
      }
      return { data: data.map(expenseData), meta: { created, skipped } };
    });
  }

  private async snapshot(
    manager: EntityManager,
    userId: string,
    tripId: string,
    day: string,
    write = false,
  ) {
    const { trip } = await tripAccess(manager, userId, tripId, write);
    validateEventDay(day, trip);
    const events = await manager.find(PlanEventsEntity, {
      where: { tripId, startDate: day },
      relations: { place: true },
      order: { id: 'ASC' },
    });
    const input: CostInput = {
      trip: { country: trip.country, name: trip.name },
      day,
      events: events.map((event) => ({
        id: event.id,
        title: event.title,
        startDate: event.startDate,
        startTime: event.startTime,
        endDate: event.endDate,
        endTime: event.endTime,
        description:
          event.description +
          (event.placeLabelSnapshot ? `\nМесто: ${event.placeLabelSnapshot}` : ''),
        place: event.place
          ? {
              name: event.place.name,
              address: event.place.address,
              description: event.place.description,
            }
          : null,
      })),
    };
    const hash = createHash('sha256')
      .update(
        JSON.stringify({
          calculationVersion,
          model: this.provider.model,
          pricingDate: new Date().toISOString().slice(0, 10),
          input,
        }),
      )
      .digest('hex');
    return { input, hash };
  }

  private async response(
    manager: EntityManager,
    estimate: DayCostEstimatesEntity,
    currentHash: string,
  ) {
    const costs = await manager.find(EventCostEstimatesEntity, {
      where: { dayCostEstimateId: estimate.id },
      order: { eventId: 'ASC' },
    });
    return {
      data: {
        id: estimate.id,
        tripId: estimate.tripId,
        date: estimate.date,
        inputHash: estimate.inputHash,
        calculationVersion: estimate.calculationVersion,
        providerModel: estimate.providerModel,
        currency: estimate.currency,
        calculatedAt: estimate.calculatedAt,
        costs,
        total: formatMoney(costs.reduce((sum, cost) => sum + moneyCents(cost.amount), 0n)),
        isCurrent: estimate.inputHash === currentHash,
      },
    };
  }
}
