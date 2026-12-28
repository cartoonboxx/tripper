import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MediaController } from './media.controller.js';
import { MediaService, MAX_PHOTO_SIZE } from './media.service.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';

const service = { upload: vi.fn().mockResolvedValue({ data: { photo: '/photos/test.png' } }) };
let app: INestApplication;
let authenticated = true;
let csrf = true;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [MediaController],
    providers: [{ provide: MediaService, useValue: service }],
  })
    .overrideGuard(SessionGuard)
    .useValue({ canActivate: () => authenticated })
    .overrideGuard(CsrfGuard)
    .useValue({ canActivate: () => csrf })
    .compile();
  app = module.createNestApplication();
  await app.init();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => {
  vi.clearAllMocks();
  authenticated = true;
  csrf = true;
});
describe('POST /media', () => {
  it('accepts a single multipart file and returns 201', async () => {
    const result = await request(app.getHttpServer())
      .post('/media')
      .attach('file', Buffer.from('image'), 'photo.png')
      .expect(201);
    expect(result.body).toEqual({ data: { photo: '/photos/test.png' } });
    expect(service.upload).toHaveBeenCalledWith(
      expect.objectContaining({ buffer: Buffer.from('image') }),
    );
  });
  it('rejects uploads without authentication or CSRF', async () => {
    authenticated = false;
    await request(app.getHttpServer()).post('/media').expect(403);
    authenticated = true;
    csrf = false;
    await request(app.getHttpServer()).post('/media').expect(403);
    expect(service.upload).not.toHaveBeenCalled();
  });
  it('rejects multiple files and unexpected fields', async () => {
    await request(app.getHttpServer())
      .post('/media')
      .attach('file', Buffer.from('a'), 'a.png')
      .attach('file', Buffer.from('b'), 'b.png')
      .expect(400);
    await request(app.getHttpServer()).post('/media').field('ownerId', 'other').expect(400);
    await request(app.getHttpServer())
      .post('/media')
      .attach('other', Buffer.from('a'), 'a.png')
      .expect(400);
  });
  it('accepts exactly 50 MiB', async () => {
    await request(app.getHttpServer())
      .post('/media')
      .attach('file', Buffer.alloc(50 * 1024 * 1024), 'large.png')
      .expect(201);
    expect(service.upload).toHaveBeenCalledWith(expect.objectContaining({ size: MAX_PHOTO_SIZE }));
  });
  it('rejects oversized uploads before the service', async () => {
    await request(app.getHttpServer())
      .post('/media')
      .attach('file', Buffer.alloc(MAX_PHOTO_SIZE + 1), 'large.png')
      .expect(413);
    expect(service.upload).not.toHaveBeenCalled();
  });
});
