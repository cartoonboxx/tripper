import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import { CategoriesService } from '../src/categories/categories.service.js';
import { AppModule } from '../src/app.module.js';
import { UsersEntity } from '../src/users/entities/users.entity.js';

// Run only against an explicitly selected disposable PostgreSQL database.
describe.skipIf(process.env.ENTITY_DATABASE_TESTS !== 'true')('Entity schema (PostgreSQL)', () => {
  let module: TestingModule;
  let db: DataSource;
  let query: QueryRunner;
  let userId: string;
  let tripId: string;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    db = module.get(DataSource);
  });
  afterAll(async () => {
    await module?.close();
  });
  beforeEach(async () => {
    query = db.createQueryRunner();
    await query.startTransaction();
    userId = randomUUID();
    tripId = randomUUID();
    await query.query(
      `INSERT INTO users (id,name,email,password_hash) VALUES ($1,'Test',$2,'hash')`,
      [userId, `${userId}@example.com`],
    );
    await query.query(
      `INSERT INTO trips (id,created_by_id,name,country,start_date,end_date) VALUES ($1,$2,'Trip','Italy','2027-05-01','2027-05-03')`,
      [tripId, userId],
    );
  });
  afterEach(async () => {
    await query?.rollbackTransaction();
    await query?.release();
  });
  async function rejects(sql: string, values: unknown[] = [], code = '23514') {
    await query.query('SAVEPOINT invalid_write');
    await expect(query.query(sql, values)).rejects.toMatchObject({ driverError: { code } });
    await query.query('ROLLBACK TO SAVEPOINT invalid_write');
  }
  async function category(domain: 'places' | 'expenses', name = 'Museum') {
    const id = randomUUID();
    await query.query('INSERT INTO categories (id,domain,name) VALUES ($1,$2,$3)', [
      id,
      domain,
      name,
    ]);
    return id;
  }
  async function event(placeId: string | null = null) {
    const id = randomUUID();
    await query.query(
      `INSERT INTO plan_events (id,trip_id,place_id,title,start_date,start_time,end_date,end_time) VALUES ($1,$2,$3,'Museum','2027-05-01','10:00','2027-05-01','11:00')`,
      [id, tripId, placeId],
    );
    return id;
  }
  it('registers all 13 tables and no removed fields', () => {
    expect(db.entityMetadatas.map((m) => m.tableName).sort()).toEqual(
      [
        'users',
        'sessions',
        'trips',
        'trip_members',
        'invitations',
        'categories',
        'places',
        'plan_events',
        'checklists',
        'checklist_items',
        'expenses',
        'day_cost_estimates',
        'event_cost_estimates',
      ].sort(),
    );
    for (const table of ['trips', 'places', 'plan_events']) {
      const metadata = db.entityMetadatas.find((item) => item.tableName === table)!;
      expect(metadata.columns.some((column) => column.databaseName === 'photos')).toBe(false);
      const photo = metadata.columns.find((column) => column.databaseName === 'photo')!;
      expect(photo.type).toBe('text');
      expect(photo.isArray).toBe(false);
      expect(photo.default).toBe('');
    }
    for (const metadata of db.entityMetadatas) {
      expect(metadata.columns.map((c) => c.databaseName)).not.toEqual(
        expect.arrayContaining(['created_at']),
      );
      expect(metadata.columns.map((c) => c.databaseName)).not.toEqual(
        expect.arrayContaining(['updated_at']),
      );
    }
  });
  it('hides a default only for the requesting account and keeps its label available', async () => {
    const service = module.get(CategoriesService);
    const users = db.getRepository(UsersEntity);
    const ids = [randomUUID(), randomUUID()];
    await users.insert(
      ids.map((id) => ({ id, name: 'Test', email: id + '@example.com', passwordHash: 'hash' })),
    );
    try {
      const first = await service.findAll(ids[0], { domain: 'places', limit: 1 });
      const next = await service.findAll(ids[0], {
        domain: 'places',
        limit: 1,
        cursor: first.meta.nextCursor!,
      });
      const id = next.data[0].id;
      await Promise.all([service.remove(ids[0], id), service.remove(ids[0], id)]);
      const saved = await users.findOneOrFail({
        where: { id: ids[0] },
        select: { hiddenCategoryIds: true },
      });
      expect(saved.hiddenCategoryIds).toEqual([id]);
      const page = await service.findAll(ids[0], {
        domain: 'places',
        limit: 1,
        cursor: first.meta.nextCursor!,
      });
      expect(page.data[0].id).not.toBe(id);
      const visible = await service.findAll(ids[0], { limit: 50 });
      expect(visible.data.some((row) => row.id === id)).toBe(false);
      const all = await service.findAll(ids[0], { limit: 50, includeHidden: 'true' });
      expect(all.data.find((row) => row.id === id)).toMatchObject({
        isActive: false,
        name: next.data[0].name,
      });
      const other = await service.findAll(ids[1], { limit: 50 });
      expect(other.data.find((row) => row.id === id)).toMatchObject({ isActive: true });
    } finally {
      await users.delete(ids);
    }
  });

  it('normalizes email and enforces uniqueness and avatar color', async () => {
    const repo = query.manager.getRepository(UsersEntity);
    const user = await repo.save(
      repo.create({ name: 'Anna', email: '  Anna@Example.COM  ', passwordHash: 'secret' }),
    );
    expect(user.email).toBe('anna@example.com');
    expect((await repo.findOneByOrFail({ id: user.id })).passwordHash).toBeUndefined();
    await rejects(
      `INSERT INTO users (id,name,email,password_hash) VALUES ($1,'Anna','anna@example.com','hash')`,
      [randomUUID()],
      '23505',
    );
    await rejects(`UPDATE users SET email='ANNA@example.com' WHERE id=$1`, [userId]);
    await rejects(`UPDATE users SET avatar_color='invalid' WHERE id=$1`, [userId]);
  });
  it('validates trip dates, a single photo, and member roles', async () => {
    expect((await query.query('SELECT photo FROM trips WHERE id=$1', [tripId]))[0].photo).toBe('');
    await query.query('UPDATE trips SET photo=$1 WHERE id=$2', ['/one.jpg', tripId]);
    expect((await query.query('SELECT photo FROM trips WHERE id=$1', [tripId]))[0].photo).toBe(
      '/one.jpg',
    );
    await rejects(`UPDATE trips SET end_date='2027-04-30' WHERE id=$1`, [tripId]);
    await rejects(`INSERT INTO trip_members (trip_id,user_id,role) VALUES ($1,$2,'admin')`, [
      tripId,
      userId,
    ]);
  });
  it('enforces category domains, names, and non-destructive category deletion', async () => {
    const id = await category('places');
    await rejects(
      `INSERT INTO categories (id,domain,name) VALUES ($1,'places',' museum ')`,
      [randomUUID()],
      '23505',
    );
    await rejects(`INSERT INTO categories (id,domain,name) VALUES ($1,'wrong','Other')`, [
      randomUUID(),
    ]);
    await rejects(
      `INSERT INTO expenses (id,trip_id,category_id,title,amount) VALUES ($1,$2,$3,'Ticket',1)`,
      [randomUUID(), tripId, id],
      '23503',
    );
    const expenseCategory = await category('expenses');
    await rejects(
      `INSERT INTO places (id,owner_id,category_id,name) VALUES ($1,$2,$3,'Museum')`,
      [randomUUID(), userId, expenseCategory],
      '23503',
    );
    await query.query(
      `INSERT INTO places (id,owner_id,category_id,name) VALUES ($1,$2,$3,'Museum')`,
      [randomUUID(), userId, id],
    );
    await rejects('DELETE FROM categories WHERE id=$1', [id], '23503');
    await query.query('UPDATE categories SET is_active=false WHERE id=$1', [id]);
  });
  it('validates coordinates, event places, event times and preserves events when deleting a place', async () => {
    const id = randomUUID();
    await query.query(`INSERT INTO places (id,owner_id,name) VALUES ($1,$2,'Museum')`, [
      id,
      userId,
    ]);
    await rejects('UPDATE places SET latitude=91,longitude=0 WHERE id=$1', [id]);
    await rejects('UPDATE places SET latitude=10 WHERE id=$1', [id]);
    const eventId = await event(id);
    await rejects(`UPDATE plan_events SET end_time='09:00' WHERE id=$1`, [eventId]);
    await query.query('DELETE FROM places WHERE id=$1', [id]);
    expect(
      (await query.query('SELECT place_id FROM plan_events WHERE id=$1', [eventId]))[0].place_id,
    ).toBeNull();
  });
  it('supports personal checklists and atomic position swaps', async () => {
    const id = randomUUID();
    await query.query(`INSERT INTO checklists (id,owner_id,title) VALUES ($1,$2,'Packing')`, [
      id,
      userId,
    ]);
    const first = randomUUID(),
      second = randomUUID();
    await query.query(
      `INSERT INTO checklist_items (id,checklist_id,title,position) VALUES ($1,$3,'First',0),($2,$3,'Second',1)`,
      [first, second, id],
    );
    await rejects('UPDATE checklist_items SET position=-1 WHERE id=$1', [first]);
    await query.query('UPDATE checklist_items SET position=1 WHERE id=$1', [first]);
    await query.query('UPDATE checklist_items SET position=0 WHERE id=$1', [second]);
    await query.query('SET CONSTRAINTS checklist_items_position_unique IMMEDIATE');
    await rejects('UPDATE checklist_items SET position=0 WHERE id=$1', [first], '23505');
  });
  it('validates invitation limits', async () => {
    const id = randomUUID();
    await rejects(
      `INSERT INTO invitations (id,trip_id,created_by_id,token_hash,expires_at,max_uses) VALUES ($1,$2,$3,$4,now(),0)`,
      [id, tripId, userId, id],
    );
    await query.query(
      `INSERT INTO invitations (id,trip_id,created_by_id,token_hash,expires_at,max_uses) VALUES ($1,$2,$3,$4,now(),1)`,
      [id, tripId, userId, id],
    );
    await rejects('UPDATE invitations SET use_count=-1 WHERE id=$1', [id]);
    await rejects('UPDATE invitations SET use_count=2 WHERE id=$1', [id]);
  });
  it('stores exact money and unique cost results, and updates calculation time', async () => {
    const expenseId = randomUUID();
    await rejects(`INSERT INTO expenses (id,trip_id,title,amount) VALUES ($1,$2,'Ticket',0)`, [
      expenseId,
      tripId,
    ]);
    await query.query(
      `INSERT INTO expenses (id,trip_id,title,amount) VALUES ($1,$2,'Ticket',1250.25)`,
      [expenseId, tripId],
    );
    expect(
      (await query.query('SELECT amount FROM expenses WHERE id=$1', [expenseId]))[0].amount,
    ).toBe('1250.25');
    const id = randomUUID();
    const insert = `INSERT INTO day_cost_estimates (id,trip_id,date,input_hash,calculation_version,provider_model,calculated_at) VALUES ($1,$2,'2027-05-01','hash','v1','model','2027-01-01')`;
    await query.query(insert, [id, tripId]);
    await rejects(insert, [randomUUID(), tripId], '23505');
    const eventId = await event();
    const item = randomUUID();
    const costInsert =
      'INSERT INTO event_cost_estimates (id,day_cost_estimate_id,event_id,amount) VALUES ($1,$2,$3,$4)';
    await rejects(costInsert, [item, id, eventId, -1]);
    await query.query(costInsert, [item, id, eventId, 0]);
    await rejects(costInsert, [randomUUID(), id, eventId, 10], '23505');
    await query.query(`UPDATE day_cost_estimates SET calculated_at='2027-01-02' WHERE id=$1`, [id]);
    expect(
      (
        await query.query('SELECT calculated_at FROM day_cost_estimates WHERE id=$1', [id])
      )[0].calculated_at.toISOString(),
    ).toBe('2027-01-02T00:00:00.000Z');
    await query.query('DELETE FROM plan_events WHERE id=$1', [eventId]);
    expect(await query.query('SELECT * FROM event_cost_estimates WHERE id=$1', [item])).toEqual([]);
  });
});
