import { CsrfGuard } from '../sessions/scrf.guard.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ChecklistsController } from './checklists.controller.js';
import { ChecklistsService } from './checklists.service.js';

const id = '60000000-0000-4000-8000-000000000001';
const service = {
  create: vi.fn().mockResolvedValue({ data: {} }),
  findAll: vi.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } }),
  update: vi.fn(),
  updateItem: vi.fn().mockResolvedValue({ data: {} }),
  reorderItems: vi.fn().mockResolvedValue({ data: {} }),
  remove: vi.fn(),
  removeItem: vi.fn(),
};
let app: INestApplication;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [ChecklistsController],
    providers: [{ provide: ChecklistsService, useValue: service }],
  })
    .overrideGuard(CsrfGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SessionGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication();
  app.use((req: { user?: { id: string } }, _res: unknown, next: () => void) => {
    req.user = { id: 'owner' };
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      errorHttpStatusCode: 422,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => vi.clearAllMocks());

describe('Checklist HTTP contract', () => {
  it('creates lists with trimmed titles', async () => {
    await request(app.getHttpServer()).post('/checklists').send({ title: ' Packing ' }).expect(201);
    expect(service.create).toHaveBeenCalledWith(
      'owner',
      expect.objectContaining({ title: 'Packing' }),
    );
  });
  it.each([{ title: ' ' }, { title: 'a'.repeat(161) }, { title: 'Packing', ownerId: id }])(
    'rejects invalid create bodies %j',
    async (body) => {
      await request(app.getHttpServer()).post('/checklists').send(body).expect(422);
      expect(service.create).not.toHaveBeenCalled();
    },
  );
  it('uses pagination defaults and validates query parameters', async () => {
    await request(app.getHttpServer()).get('/checklists').expect(200);
    expect(service.findAll).toHaveBeenCalledWith('owner', expect.objectContaining({ limit: 50 }));
    await request(app.getHttpServer()).get('/checklists?limit=101').expect(422);
    await request(app.getHttpServer()).get('/checklists?tripId=invalid').expect(422);
  });
  it('validates path UUIDs and requires checklist PATCH title', async () => {
    await request(app.getHttpServer()).get('/checklists/invalid').expect(400);
    await request(app.getHttpServer()).patch(`/checklists/${id}`).send({}).expect(422);
    await request(app.getHttpServer())
      .patch(`/checklists/${id}`)
      .send({ title: 'Docs', tripId: id })
      .expect(422);
  });
  it('preserves boolean false and rejects null and string booleans', async () => {
    const path = `/checklists/${id}/items/${id}`;
    await request(app.getHttpServer()).patch(path).send({ checked: false }).expect(200);
    expect(service.updateItem).toHaveBeenCalledWith(
      'owner',
      id,
      id,
      expect.objectContaining({ checked: false }),
    );
    await request(app.getHttpServer()).patch(path).send({ checked: null }).expect(422);
    await request(app.getHttpServer()).patch(path).send({ checked: 'false' }).expect(422);
  });
  it('accepts empty order and rejects duplicates', async () => {
    const path = `/checklists/${id}/item-order`;
    await request(app.getHttpServer()).put(path).send({ itemIds: [] }).expect(200);
    await request(app.getHttpServer())
      .put(path)
      .send({ itemIds: [id, id] })
      .expect(422);
  });
  it('returns 204 without a body on deletion', async () => {
    const response = await request(app.getHttpServer()).delete(`/checklists/${id}`).expect(204);
    expect(response.text).toBe('');
    await request(app.getHttpServer()).delete(`/checklists/${id}/items/${id}`).expect(204);
    expect(service.removeItem).toHaveBeenCalledWith('owner', id, id);
  });
});
