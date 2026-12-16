import { TripMembersEntity } from '../src/trips/entities/trip-member.entity.js';
import { PlacesEntity } from '../src/places/entities/place.entity.js';
import { InvitationsEntity } from '../src/users/entities/invitation.entity.js';
import { PlanEventsEntity } from '../src/trips/entities/plan-event.entity.js';
import { DayCostEstimatesEntity } from '../src/trips/entities/day-cost-estimate.entity.js';
import { EventCostEstimatesEntity } from '../src/trips/entities/event-cost-estimate.entity.js';
import { ChecklistEntity } from '../src/checklists/entities/checklist.entity.js';
import { ChecklistItemsEntity } from '../src/checklists/entities/checklist-item.entity.js';
import { randomUUID } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { UsersService } from '../src/users/users.service.js';
import { hashPassword } from '../src/users/password.js';
import { UsersEntity } from '../src/users/entities/users.entity.js';
import { SessionsEntity } from '../src/sessions/entities/session.entity.js';
import { TripsEntity } from '../src/trips/entities/trips.entity.js';
import { CategoriesEntity } from '../src/categories/entities/category.entity.js';
import { ExpensesEntity } from '../src/trips/entities/expense.entity.js';

// A unique schema isolates this test from all existing application data.
describe.skipIf(process.env.TRIP_DATABASE_TESTS !== 'true')('Account deletion (PostgreSQL)', () => {
  const schema = `tripper_test_${randomUUID().replaceAll('-', '')}`;
  let db: DataSource;
  beforeAll(async () => {
    await ConfigModule.forRoot({ isGlobal: true });
    db = new DataSource({
      type: 'postgres',
      host: process.env.POSTGRES_HOST,
      port: Number(process.env.POSTGRES_PORT),
      username: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DATABASE,
      schema,
      entities: [
        UsersEntity,
        SessionsEntity,
        TripsEntity,
        CategoriesEntity,
        ExpensesEntity,
        TripMembersEntity,
        PlacesEntity,
        InvitationsEntity,
        PlanEventsEntity,
        DayCostEstimatesEntity,
        EventCostEstimatesEntity,
        ChecklistEntity,
        ChecklistItemsEntity,
      ],
      synchronize: false,
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
  });
  afterAll(async () => {
    if (db?.isInitialized) {
      await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await db.destroy();
    }
  });
  it('cascades owned data and keeps other users trips and expenses', async () => {
    const user = await db.manager.save(UsersEntity, {
      name: 'Owner',
      email: 'owner@example.test',
      passwordHash: await hashPassword('correct-password'),
    });
    const other = await db.manager.save(UsersEntity, {
      name: 'Other',
      email: 'other@example.test',
      passwordHash: 'hash',
    });
    const trip = await db.manager.save(TripsEntity, {
      createdById: user.id,
      name: 'Owned trip',
      country: 'Italy',
      startDate: '2027-01-01',
      endDate: '2027-01-02',
    });
    const otherTrip = await db.manager.save(TripsEntity, {
      createdById: other.id,
      name: 'Other trip',
      country: 'Italy',
      startDate: '2027-01-01',
      endDate: '2027-01-02',
    });
    const category = await db.manager.save(CategoriesEntity, {
      ownerId: user.id,
      domain: 'expenses',
      name: 'Personal',
    });
    const expense = await db.manager.save(ExpensesEntity, {
      tripId: otherTrip.id,
      categoryId: category.id,
      title: 'Shared expense',
      amount: '100',
    });
    const session = await db.manager.save(SessionsEntity, {
      userId: user.id,
      tokenHash: 'b'.repeat(64),
      expiresAt: new Date(Date.now() + 60000),
    });
    await db.manager.save(SessionsEntity, {
      userId: user.id,
      tokenHash: 'c'.repeat(64),
      expiresAt: new Date(Date.now() + 60000),
    });
    const service = new UsersService(db);
    await expect(
      service.removeMe(user.id, session, { currentPassword: 'wrong-password' }),
    ).rejects.toThrow();
    expect(await db.manager.existsBy(TripsEntity, { id: trip.id })).toBe(true);
    await service.removeMe(user.id, session, { currentPassword: 'correct-password' });
    expect(await db.manager.existsBy(UsersEntity, { id: user.id })).toBe(false);
    expect(await db.manager.existsBy(UsersEntity, { id: other.id })).toBe(true);
    expect(await db.manager.existsBy(TripsEntity, { id: trip.id })).toBe(false);
    expect(await db.manager.existsBy(TripsEntity, { id: otherTrip.id })).toBe(true);
    expect(await db.manager.countBy(SessionsEntity, { userId: user.id })).toBe(0);
    expect(await db.manager.countBy(CategoriesEntity, { ownerId: user.id })).toBe(0);
    expect(await db.manager.findOneByOrFail(ExpensesEntity, { id: expense.id })).toMatchObject({
      categoryId: null,
      title: 'Shared expense',
    });
  });
});
