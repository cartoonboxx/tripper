import { ChecklistsModule } from '../src/checklists/checklists.module.js';
import { ChecklistEntity } from '../src/checklists/entities/checklist.entity.js';
import { ChecklistItemsEntity } from '../src/checklists/entities/checklist-item.entity.js';
import { Global, Module, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { TripsModule } from '../src/trips/trips.module.js';
import { TripCostProvider } from '../src/trips/trip-cost.provider.js';
import { CsrfService } from '../src/sessions/csrf.service.js';
import { UsersEntity } from '../src/users/entities/users.entity.js';
import { InvitationsEntity } from '../src/users/entities/invitation.entity.js';
import { SessionsEntity } from '../src/sessions/entities/session.entity.js';
import { TripsEntity } from '../src/trips/entities/trips.entity.js';
import { TripMembersEntity } from '../src/trips/entities/trip-member.entity.js';
import { PlanEventsEntity } from '../src/trips/entities/plan-event.entity.js';
import { ExpensesEntity } from '../src/trips/entities/expense.entity.js';
import { PlacesEntity } from '../src/places/entities/place.entity.js';
import { CategoriesEntity } from '../src/categories/entities/category.entity.js';
import { DayCostEstimatesEntity } from '../src/trips/entities/day-cost-estimate.entity.js';
import { EventCostEstimatesEntity } from '../src/trips/entities/event-cost-estimate.entity.js';

let db: DataSource;
@Global()
@Module({ providers: [{ provide: DataSource, useFactory: () => db }], exports: [DataSource] })
class TestDatabaseModule {}

// Uses a unique, disposable schema; existing tables and records are never touched.
describe.skipIf(process.env.TRIP_DATABASE_TESTS !== 'true')(
  'Trip resources HTTP + PostgreSQL',
  () => {
    const schema = `tripper_test_${randomUUID().replaceAll('-', '')}`;
    let app: INestApplication<App>;
    let csrf: CsrfService;
    let owner: UsersEntity;
    let viewer: UsersEntity;
    let outsider: UsersEntity;
    let trip: TripsEntity;
    const provider = { model: 'test-model', estimate: vi.fn() };
    const tokens = new Map<string, string>();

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
          ChecklistEntity,
          ChecklistItemsEntity,
          UsersEntity,
          InvitationsEntity,
          SessionsEntity,
          TripsEntity,
          TripMembersEntity,
          PlanEventsEntity,
          ExpensesEntity,
          PlacesEntity,
          CategoriesEntity,
          DayCostEstimatesEntity,
          EventCostEstimatesEntity,
        ],
      });
      await db.initialize();
      await db.query(`CREATE SCHEMA "${schema}"`);
      await db.synchronize();
      const module = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true }),
          TestDatabaseModule,
          TripsModule,
          ChecklistsModule,
        ],
      })
        .overrideProvider(TripCostProvider)
        .useValue(provider)
        .compile();
      app = module.createNestApplication();
      app.use(cookieParser());
      app.useGlobalPipes(
        new ValidationPipe({
          transform: true,
          whitelist: true,
          forbidNonWhitelisted: true,
          errorHttpStatusCode: 422,
        }),
      );
      await app.init();
      csrf = module.get(CsrfService);
    }, 30000);
    afterAll(async () => {
      await app?.close();
      if (db?.isInitialized) {
        await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
        await db.destroy();
      }
    });
    beforeEach(async () => {
      await db.query(`TRUNCATE TABLE "${schema}"."users" CASCADE`);
      tokens.clear();
      provider.estimate
        .mockReset()
        .mockImplementation(async (input) =>
          input.events.map((event: { id: string }) => ({ eventId: event.id, amount: '12.30' })),
        );
      const createUser = async (name: string) => {
        const user = await db.manager.save(
          db.manager.create(UsersEntity, {
            name,
            email: `${name}@example.com`,
            passwordHash: 'test-only',
          }),
        );
        const token = randomBytes(32).toString('hex');
        tokens.set(user.id, token);
        await db.manager.save(
          db.manager.create(SessionsEntity, {
            userId: user.id,
            tokenHash: createHash('sha256').update(token).digest('hex'),
            expiresAt: new Date(Date.now() + 3600000),
            revokedAt: null,
          }),
        );
        return user;
      };
      owner = await createUser('owner');
      viewer = await createUser('viewer');
      outsider = await createUser('outsider');
      trip = await db.manager.save(
        db.manager.create(TripsEntity, {
          name: 'Italy',
          country: 'Italy',
          createdById: owner.id,
          startDate: '2027-01-01',
          endDate: '2027-01-03',
        }),
      );
      await db.manager.save(
        db.manager.create(TripMembersEntity, {
          tripId: trip.id,
          userId: owner.id,
          role: 'organizer',
        }),
      );
      await db.manager.save(
        db.manager.create(TripMembersEntity, {
          tripId: trip.id,
          userId: viewer.id,
          role: 'viewer',
        }),
      );
    });
    function auth(user = owner) {
      const entry = csrf.issue();
      return {
        Cookie: `tripper_session=${tokens.get(user.id)}; tripper_csrf=${entry.cookieValue}`,
        'X-CSRF-Token': entry.token,
      };
    }
    const http = () => request(app.getHttpServer());

    it('replays offline creates once and rejects a different session owner', async () => {
      const clientId = randomUUID();
      const itemId = randomUUID();
      for (let i = 0; i < 2; i++) {
        await http()
          .post('/checklists')
          .set(auth())
          .send({ title: 'Документы', clientId })
          .expect(201);
        await http()
          .post('/checklists/' + clientId + '/items')
          .set(auth())
          .send({ title: 'Паспорт', clientId: itemId })
          .expect(201);
      }
      expect(await db.manager.countBy(ChecklistItemsEntity, { checklistId: clientId })).toBe(1);
      await http()
        .patch('/checklists/' + clientId)
        .set(auth())
        .set('X-Tripper-User', viewer.id)
        .send({ title: 'Wrong' })
        .expect(401);
    });

    it('transfers owned data with new references and rolls back invalid files', async () => {
      const category = await db.manager.save(
        db.manager.create(CategoriesEntity, { ownerId: owner.id, name: 'Cafe', domain: 'places' }),
      );
      const place = await db.manager.save(
        db.manager.create(PlacesEntity, {
          ownerId: owner.id,
          name: 'Lunch',
          categoryId: category.id,
        }),
      );
      const event = await db.manager.save(
        db.manager.create(PlanEventsEntity, {
          tripId: trip.id,
          title: 'Lunch',
          placeId: place.id,
          startDate: trip.startDate,
          endDate: trip.startDate,
          startTime: '11:00',
          endTime: '12:00',
        }),
      );
      await db.manager.insert(ExpensesEntity, {
        tripId: trip.id,
        title: 'Food',
        amount: '15.00',
        sourceEventId: event.id,
      });
      const list = await db.manager.save(
        db.manager.create(ChecklistEntity, { ownerId: owner.id, tripId: trip.id, title: 'Pack' }),
      );
      await db.manager.insert(ChecklistItemsEntity, {
        checklistId: list.id,
        title: 'Bag',
        checked: true,
        position: 0,
      });
      const file = (await http().get('/transfer').set(auth()).expect(200)).body.data;
      expect(JSON.stringify(file)).not.toContain(owner.id);
      await http()
        .post('/transfer')
        .set(auth(viewer))
        .send({ ...file, version: 2 })
        .expect(422);
      await http()
        .post('/transfer')
        .set(auth(viewer))
        .send({ ...file, trips: [{ ...file.trips[0], createdById: owner.id }] })
        .expect(422);
      expect((await http().get('/transfer').set(auth(viewer))).body.data.trips).toEqual([]);
      await http()
        .post('/transfer')
        .set(auth(viewer))
        .send({ ...file, checklists: [{ title: 'Bad', items: [], tripId: randomUUID() }] })
        .expect(422);
      expect(await db.manager.countBy(TripsEntity, { createdById: viewer.id })).toBe(0);
      await http().post('/transfer').set(auth(viewer)).send(file).expect(201);
      const copy = (await http().get('/transfer').set(auth(viewer))).body.data;
      expect(copy.trips[0].id).not.toBe(trip.id);
      expect(copy.events[0].placeId).toBe(copy.places[0].id);
      expect(copy.places[0].categoryId).toBe(copy.categories[0].id);
      expect(copy.expenses[0].sourceEventId).toBe(copy.events[0].id);
      expect(copy.checklists[0]).toMatchObject({
        tripId: copy.trips[0].id,
        items: [{ title: 'Bag', checked: true }],
      });
    });

    it('persists checklist CRUD, item edits, checks and reordering with owner isolation', async () => {
      await http()
        .post('/checklists')
        .set('Cookie', `tripper_session=${tokens.get(owner.id)}`)
        .send({ title: 'Packing' })
        .expect(403);
      const created = await http()
        .post('/checklists')
        .set(auth())
        .send({ title: ' Packing ' })
        .expect(201);
      const path = `/checklists/${created.body.data.id}`;
      expect(created.body.data).toMatchObject({ title: 'Packing', tripId: null, items: [] });
      await http().get(path).set(auth(outsider)).expect(404);
      await http().patch(path).set(auth(outsider)).send({ title: 'No' }).expect(404);
      await http().delete(path).set(auth(outsider)).expect(404);
      const added = await Promise.all(
        ['Passport', 'Tickets', 'Charger'].map((title) =>
          http().post(`${path}/items`).set(auth()).send({ title }).expect(201),
        ),
      );
      const ids = added.map((response) => response.body.data.id);
      const positions = added
        .map((response) => response.body.data.position)
        .sort((a: number, b: number) => a - b);
      expect(positions).toEqual([0, 1, 2]);
      await http()
        .patch(`${path}/items/${ids[0]}`)
        .set(auth())
        .send({ title: 'ID card', checked: true })
        .expect(200);
      await http().patch(path).set(auth()).send({ title: 'Documents' }).expect(200);
      await http()
        .put(`${path}/item-order`)
        .set(auth())
        .send({ itemIds: [ids[2], ids[0]] })
        .expect(422);
      await http()
        .put(`${path}/item-order`)
        .set(auth())
        .send({ itemIds: [ids[2], ids[0], ids[1]] })
        .expect(200);
      const ordered = (await http().get(path).set(auth()).expect(200)).body.data;
      expect(ordered.title).toBe('Documents');
      expect(ordered.items.map((item: { id: string }) => item.id)).toEqual([
        ids[2],
        ids[0],
        ids[1],
      ]);
      expect(ordered.items[1]).toMatchObject({ title: 'ID card', checked: true, position: 1 });
      await http()
        .patch(`${path}/items/${ids[0]}`)
        .set(auth(outsider))
        .send({ checked: false })
        .expect(404);
      await http().delete(`${path}/items/${ids[2]}`).set(auth()).expect(204);
      const items = (await http().get(path).set(auth()).expect(200)).body.data.items;
      expect(items.map((item: { position: number }) => item.position)).toEqual([0, 1]);
      expect(items[0]).toMatchObject({ id: ids[0], checked: true });
      await http().delete(path).set(auth()).expect(204);
      await http().get(path).set(auth()).expect(404);
      expect(await db.manager.count(ChecklistItemsEntity)).toBe(0);
    });

    it('copies personal checklists into a trip with new IDs and reset checks', async () => {
      const created = await http()
        .post('/checklists')
        .set(auth())
        .send({ title: 'Packing' })
        .expect(201);
      const id = created.body.data.id;
      const item = await http()
        .post(`/checklists/${id}/items`)
        .set(auth())
        .send({ title: 'Passport' })
        .expect(201);
      await http()
        .patch(`/checklists/${id}/items/${item.body.data.id}`)
        .set(auth())
        .send({ checked: true })
        .expect(200);
      await http()
        .post(`/checklists/${id}/copy`)
        .set(auth(outsider))
        .send({ tripId: trip.id })
        .expect(404);
      const copy = await http()
        .post(`/checklists/${id}/copy`)
        .set(auth())
        .send({ tripId: trip.id })
        .expect(201);
      expect(copy.body.data).toMatchObject({ tripId: trip.id, title: 'Packing' });
      expect(copy.body.data.id).not.toBe(id);
      expect(copy.body.data.items[0].id).not.toBe(item.body.data.id);
      expect(copy.body.data.items[0]).toMatchObject({
        title: 'Passport',
        checked: false,
        position: 0,
      });
      expect(
        (await http().get(`/checklists/${id}`).set(auth()).expect(200)).body.data.items[0].checked,
      ).toBe(true);
      expect(
        (await http().get('/checklists').set(auth()).expect(200)).body.data.map(
          (list: { id: string }) => list.id,
        ),
      ).toEqual([id]);
      expect(
        (
          await http().get('/checklists').query({ tripId: trip.id }).set(auth()).expect(200)
        ).body.data.map((list: { id: string }) => list.id),
      ).toEqual([copy.body.data.id]);
      expect(
        (await http().get('/checklists').query({ tripId: trip.id }).set(auth(viewer)).expect(200))
          .body.data,
      ).toEqual([]);
      await http()
        .post(`/checklists/${copy.body.data.id}/copy`)
        .set(auth())
        .send({ tripId: trip.id })
        .expect(422);
      await http()
        .post('/checklists')
        .set(auth())
        .send({ title: 'Trip list', tripId: trip.id })
        .expect(201);
    });

    it('creates and patches all trip fields declared in the contract', async () => {
      const response = await http()
        .post('/trips')
        .set(auth())
        .send({
          name: 'France',
          country: 'France',
          startDate: '2027-02-01',
          endDate: '2027-02-03',
          notes: 'Tickets',
          photo: '/trip.jpg',
        })
        .expect(201);
      expect(response.body.data).toMatchObject({
        role: 'organizer',
        notes: 'Tickets',
        photo: '/trip.jpg',
      });
      await http()
        .patch(`/trips/${response.body.data.id}`)
        .set(auth())
        .send({ notes: 'New notes', photo: '' })
        .expect(200);
      expect(
        (await http().get(`/trips/${response.body.data.id}`).set(auth()).expect(200)).body.data,
      ).toMatchObject({ notes: 'New notes', photo: '', role: 'organizer' });
    });

    it('creates, paginates, summarizes and patches expenses with exact decimal totals', async () => {
      const base = `/trips/${trip.id}/expenses`;
      const first = await http()
        .post(base)
        .set(auth())
        .send({ title: 'Ticket', amount: '0.10' })
        .expect(201);
      await http().post(base).set(auth()).send({ title: 'Food', amount: '0.20' }).expect(201);
      expect(first.body.data).not.toHaveProperty('categoryDomain');
      const summary = await http().get(`${base}/summary`).set(auth(viewer)).expect(200);
      expect(summary.body.data).toMatchObject({ total: '0.30', count: 2, currency: 'RUB' });
      const page = await http().get(`${base}?limit=1`).set(auth()).expect(200);
      expect(page.body.data).toHaveLength(1);
      const next = await http()
        .get(base)
        .query({ limit: 1, cursor: page.body.meta.nextCursor })
        .set(auth())
        .expect(200);
      expect(next.body.data).toHaveLength(1);
      expect(next.body.data[0].id).not.toBe(page.body.data[0].id);
      await http()
        .patch(`${base}/${first.body.data.id}`)
        .set(auth())
        .send({ amount: '0.35' })
        .expect(200);
      expect((await http().get(`${base}/summary`).set(auth()).expect(200)).body.data.total).toBe(
        '0.55',
      );
      await http().delete(`${base}/${first.body.data.id}`).set(auth()).expect(204);
      await http().post(base).set(auth(viewer)).send({ title: 'No', amount: '1' }).expect(403);
      await http().get(base).set(auth(outsider)).expect(404);
      await http().post(base).set(auth()).send({ title: 'Zero', amount: '0.00' }).expect(422);
    });

    it('enforces category ownership, domains and filtering', async () => {
      const category = await db.manager.save(
        db.manager.create(CategoriesEntity, {
          name: 'Food',
          ownerId: owner.id,
          domain: 'expenses',
        }),
      );
      const foreign = await db.manager.save(
        db.manager.create(CategoriesEntity, {
          name: 'Other',
          ownerId: outsider.id,
          domain: 'expenses',
        }),
      );
      const wrong = await db.manager.save(
        db.manager.create(CategoriesEntity, { name: 'Park', ownerId: owner.id, domain: 'places' }),
      );
      const base = `/trips/${trip.id}/expenses`;
      await http()
        .post(base)
        .set(auth())
        .send({ title: 'Food', amount: '12.3', categoryId: category.id })
        .expect(201);
      for (const id of [foreign.id, wrong.id])
        await http()
          .post(base)
          .set(auth())
          .send({ title: 'No', amount: '1', categoryId: id })
          .expect(404);
      expect(
        (
          await http()
            .get(`${base}/summary`)
            .query({ categoryId: category.id })
            .set(auth())
            .expect(200)
        ).body.data.byCategory[0],
      ).toMatchObject({ name: 'Food', total: '12.30' });
      await db.manager.update(CategoriesEntity, category.id, { isActive: false });
      expect(
        (await http().get(base).query({ categoryId: category.id }).set(auth()).expect(200)).body
          .data,
      ).toHaveLength(1);
    });

    it('protects expense scoping across trips and requires CSRF', async () => {
      const expense = await http()
        .post(`/trips/${trip.id}/expenses`)
        .set(auth())
        .send({ title: 'Ticket', amount: '1' })
        .expect(201);
      await http()
        .delete(`/trips/${trip.id}/expenses/${expense.body.data.id}`)
        .set('Cookie', `tripper_session=${tokens.get(owner.id)}`)
        .expect(403);
      await http()
        .patch(`/trips/${trip.id}/expenses/${randomUUID()}`)
        .set(auth())
        .send({ title: 'No' })
        .expect(404);
    });

    it('lists safe member fields, removes viewers and preserves the last organizer', async () => {
      const base = `/trips/${trip.id}/members`;
      const result = await http().get(base).set(auth(viewer)).expect(200);
      expect(result.body.data).toHaveLength(2);
      expect(result.body.data[0]).not.toHaveProperty('passwordHash');
      await http().delete(`${base}/${owner.id}`).set(auth()).expect(409);
      await http().delete(`${base}/${owner.id}`).set(auth(viewer)).expect(403);
      await http().delete(`${base}/${viewer.id}`).set(auth()).expect(204);
      await http().get(base).set(auth(viewer)).expect(404);
    });

    it('creates opaque invitations, previews only public fields and accepts idempotently', async () => {
      const response = await http()
        .post(`/trips/${trip.id}/invitations`)
        .set(auth())
        .send({ expiresAt: new Date(Date.now() + 3600000).toISOString(), maxUses: 1 })
        .expect(201);
      expect(response.body.data).not.toHaveProperty('tokenHash');
      const token = new URL(response.body.data.url).pathname.split('/').at(-1)!;
      const preview = await http().get(`/invitations/${token}`).expect(200);
      expect(preview.body.data.trip).toEqual({
        name: trip.name,
        country: trip.country,
        startDate: trip.startDate,
        endDate: trip.endDate,
      });
      await http().post(`/invitations/${token}/accept`).set(auth(outsider)).expect(200);
      await http().post(`/invitations/${token}/accept`).set(auth(outsider)).expect(200);
      const saved = await db.manager.findOneByOrFail(InvitationsEntity, {
        id: response.body.data.id,
      });
      expect(saved.useCount).toBe(1);
      expect(saved.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
      await http().delete(`/trips/${trip.id}/invitations/${saved.id}`).set(auth()).expect(204);
      await http().get(`/invitations/${token}`).expect(404);
      await http().post(`/invitations/${token}/accept`).set(auth(outsider)).expect(404);
    });

    it('serializes competing invitation accepts to enforce maxUses', async () => {
      const extra = await db.manager.save(
        db.manager.create(UsersEntity, {
          name: 'extra',
          email: 'extra@example.com',
          passwordHash: 'test',
        }),
      );
      const token = randomBytes(32).toString('hex');
      tokens.set(extra.id, token);
      await db.manager.save(
        db.manager.create(SessionsEntity, {
          userId: extra.id,
          tokenHash: createHash('sha256').update(token).digest('hex'),
          expiresAt: new Date(Date.now() + 3600000),
          revokedAt: null,
        }),
      );
      const invite = await http()
        .post(`/trips/${trip.id}/invitations`)
        .set(auth())
        .send({ expiresAt: new Date(Date.now() + 3600000).toISOString(), maxUses: 1 })
        .expect(201);
      const inviteToken = new URL(invite.body.data.url).pathname.split('/').at(-1)!;
      const results = await Promise.all(
        [outsider, extra].map((user) =>
          http().post(`/invitations/${inviteToken}/accept`).set(auth(user)),
        ),
      );
      expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([200, 410]);
    });

    it('persists cost estimates and detects changed plans without calling the provider on reads', async () => {
      await db.manager.update(TripsEntity, trip.id, { country: 'москва' });
      const event = await db.manager.save(
        db.manager.create(PlanEventsEntity, {
          tripId: trip.id,
          title: 'Прогулка',
          description: 'Прогулка бесплатная, затем музей: билет 850 RUB на взрослого.',
          startDate: '2027-01-01',
          endDate: '2027-01-01',
          startTime: '10:00',
          endTime: '11:00',
          placeId: null,
          placeLabelSnapshot: null,
        }),
      );
      const path = `/trips/${trip.id}/days/2027-01-01/cost-estimate`;
      await http().get(path).set(auth()).expect(404);
      await http().post(path).set(auth(viewer)).expect(403);
      const calculated = await http().post(path).set(auth()).expect(200);
      expect(calculated.body.data).toMatchObject({ total: '12.30', isCurrent: true });
      expect((await http().get(path).set(auth(viewer)).expect(200)).body.data.isCurrent).toBe(true);
      expect(provider.estimate).toHaveBeenCalledOnce();
      expect(provider.estimate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          events: [
            expect.objectContaining({
              id: event.id,
              title: 'Прогулка',
              description: 'Прогулка бесплатная, затем музей: билет 850 RUB на взрослого.',
            }),
          ],
        }),
      );
      await db.manager.update(PlanEventsEntity, event.id, { description: 'Changed' });
      expect((await http().get(path).set(auth()).expect(200)).body.data.isCurrent).toBe(false);
      await http().post(path).set(auth()).expect(200);
      expect(provider.estimate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          events: [
            expect.objectContaining({ id: event.id, title: 'Прогулка', description: 'Changed' }),
          ],
        }),
      );
      expect(await db.manager.count(DayCostEstimatesEntity)).toBe(1);
      expect(await db.manager.count(EventCostEstimatesEntity)).toBe(1);
    });

    async function costEvent(title: string, date = '2027-01-01') {
      return db.manager.save(
        db.manager.create(PlanEventsEntity, {
          tripId: trip.id,
          title,
          startDate: date,
          endDate: date,
          startTime: '10:00',
          endTime: '11:00',
        }),
      );
    }

    it('imports current estimates atomically, skips free events and is safe to retry concurrently', async () => {
      const paid = await costEvent('Same title');
      const another = await costEvent('Same title');
      const free = await costEvent('Free');
      provider.estimate.mockImplementationOnce(async () => [
        { eventId: paid.id, amount: '850.50' },
        { eventId: another.id, amount: '850.50' },
        { eventId: free.id, amount: '0.00' },
      ]);
      await http().post(`/trips/${trip.id}/days/2027-01-01/cost-estimate`).set(auth()).expect(200);
      const path = `/trips/${trip.id}/expenses/from-analysis`;
      await http().post(path).set(auth(viewer)).expect(403);
      await http().post(path).set(auth(outsider)).expect(404);
      await http()
        .post(path)
        .set('Cookie', `tripper_session=${tokens.get(owner.id)}`)
        .expect(403);
      const responses = await Promise.all([
        http().post(path).set(auth()),
        http().post(path).set(auth()),
      ]);
      expect(responses.map((response) => response.status)).toEqual([200, 200]);
      expect(
        responses
          .map((response) => response.body.meta.created)
          .sort((a: number, b: number) => a - b),
      ).toEqual([0, 2]);
      expect(await db.manager.count(ExpensesEntity)).toBe(2);
      const saved = await db.manager.findOneByOrFail(ExpensesEntity, { sourceEventId: paid.id });
      expect(saved).toMatchObject({ title: 'Same title', amount: '850.50', categoryId: null });
      await http()
        .patch(`/trips/${trip.id}/expenses/${saved.id}`)
        .set(auth())
        .send({ title: 'Actual ticket', amount: '900' })
        .expect(200);
      await http().post(`/trips/${trip.id}/days/2027-01-01/cost-estimate`).set(auth()).expect(200);
      const retried = await http().post(path).set(auth()).expect(200);
      expect(retried.body.meta).toEqual({ created: 1, skipped: 2 });
      expect(
        retried.body.data.find((expense: { id: string }) => expense.id === saved.id),
      ).toMatchObject({ title: 'Actual ticket', amount: '900.00' });
      await http().delete(`/trips/${trip.id}/events/${paid.id}`).set(auth()).expect(204);
      expect(await db.manager.findOneByOrFail(ExpensesEntity, { id: saved.id })).toMatchObject({
        sourceEventId: null,
        amount: '900.00',
      });
    });

    it('saves estimates from multiple days in schedule order', async () => {
      await costEvent('Tomorrow', '2027-01-02');
      await costEvent('Today');
      for (const date of ['2027-01-01', '2027-01-02']) {
        await http().post(`/trips/${trip.id}/days/${date}/cost-estimate`).set(auth()).expect(200);
      }
      const result = await http()
        .post(`/trips/${trip.id}/expenses/from-analysis`)
        .set(auth())
        .expect(200);
      expect(result.body.meta).toEqual({ created: 2, skipped: 0 });
      expect(result.body.data.map((row: { title: string }) => row.title)).toEqual([
        'Today',
        'Tomorrow',
      ]);
    });

    it('rejects missing, stale and incomplete analyses without importing a partial trip', async () => {
      await costEvent('First day');
      const second = await costEvent('Second day', '2027-01-02');
      const path = `/trips/${trip.id}/expenses/from-analysis`;
      await http().post(path).set(auth()).expect(409);
      await http().post(`/trips/${trip.id}/days/2027-01-01/cost-estimate`).set(auth()).expect(200);
      await http().post(path).set(auth()).expect(409);
      expect(await db.manager.count(ExpensesEntity)).toBe(0);
      await http().post(`/trips/${trip.id}/days/2027-01-02/cost-estimate`).set(auth()).expect(200);
      await db.manager.update(PlanEventsEntity, second.id, { description: 'Changed' });
      await http().post(path).set(auth()).expect(409);
      expect(await db.manager.count(ExpensesEntity)).toBe(0);
      await http().post(`/trips/${trip.id}/days/2027-01-02/cost-estimate`).set(auth()).expect(200);
      await db.manager.delete(EventCostEstimatesEntity, { eventId: second.id });
      await http().post(path).set(auth()).expect(409);
      expect(await db.manager.count(ExpensesEntity)).toBe(0);
      expect(provider.estimate).toHaveBeenCalledTimes(3);
    });

    it('rejects stale cost calculation results and does not overwrite the database', async () => {
      const event = await db.manager.save(
        db.manager.create(PlanEventsEntity, {
          tripId: trip.id,
          title: 'Walk',
          startDate: '2027-01-01',
          endDate: '2027-01-01',
          startTime: '10:00',
          endTime: '11:00',
        }),
      );
      provider.estimate.mockImplementationOnce(async () => {
        await db.manager.update(PlanEventsEntity, event.id, { title: 'Changed during estimate' });
        return [{ eventId: event.id, amount: '10.00' }];
      });
      await http().post(`/trips/${trip.id}/days/2027-01-01/cost-estimate`).set(auth()).expect(409);
      expect(await db.manager.count(DayCostEstimatesEntity)).toBe(0);
    });
  },
);
