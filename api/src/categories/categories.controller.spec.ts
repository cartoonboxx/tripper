import { SessionGuard } from '../sessions/session.guard.js';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';

const id = '60000000-0000-4000-8000-000000000001';
const service = {
  create: vi.fn().mockResolvedValue({ data: {} }),
  findAll: vi.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } }),
  remove: vi.fn(),
};
let app: INestApplication;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [CategoriesController],
    providers: [{ provide: CategoriesService, useValue: service }],
  })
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

describe('Categories HTTP contract', () => {
  it('creates categories with trimmed names', async () => {
    await request(app.getHttpServer())
      .post('/categories')
      .send({ domain: 'places', name: ' Парк ' })
      .expect(201);
    expect(service.create).toHaveBeenCalledWith(
      'owner',
      expect.objectContaining({ domain: 'places', name: 'Парк' }),
    );
  });
  it.each([
    {},
    { domain: 'invalid', name: 'Парк' },
    { domain: 'places', name: ' ' },
    { domain: 'places', name: 'a'.repeat(81) },
    { domain: 'places', name: null },
    { domain: 'places', name: 'Парк', ownerId: id },
    { domain: 'places', name: 'Парк', isActive: false },
  ])('rejects invalid creation %j', async (body) => {
    await request(app.getHttpServer()).post('/categories').send(body).expect(422);
    expect(service.create).not.toHaveBeenCalled();
  });
  it('uses pagination defaults and parses query filters', async () => {
    await request(app.getHttpServer()).get('/categories').expect(200);
    expect(service.findAll).toHaveBeenLastCalledWith(
      'owner',
      expect.objectContaining({ limit: 50 }),
    );
    await request(app.getHttpServer()).get('/categories?domain=expenses&limit=2').expect(200);
    expect(service.findAll).toHaveBeenLastCalledWith(
      'owner',
      expect.objectContaining({ domain: 'expenses', limit: 2 }),
    );
  });
  it.each(['limit=0', 'limit=101', 'limit=1.5', 'domain=invalid', 'ownerId=other'])(
    'rejects invalid query %s',
    async (query) => {
      await request(app.getHttpServer()).get(`/categories?${query}`).expect(422);
    },
  );
  it('returns 204 without a body on deletion', async () => {
    const response = await request(app.getHttpServer()).delete(`/categories/${id}`).expect(204);
    expect(response.text).toBe('');
    expect(service.remove).toHaveBeenCalledWith('owner', id);
  });
  it('validates category UUIDs', async () => {
    await request(app.getHttpServer()).delete('/categories/invalid').expect(400);
    expect(service.remove).not.toHaveBeenCalled();
  });
  it('does not expose undocumented detail and patch endpoints', async () => {
    await request(app.getHttpServer()).get(`/categories/${id}`).expect(404);
    await request(app.getHttpServer()).patch(`/categories/${id}`).send({ name: 'New' }).expect(404);
  });
});
