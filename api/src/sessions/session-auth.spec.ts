import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ForbiddenException, ValidationPipe } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { createHash } from 'node:crypto';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { TripsController } from '../trips/trips.controller.js';
import { TripsService } from '../trips/trips.service.js';
import { UsersController } from '../users/users.controller.js';
import { UsersService } from '../users/users.service.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';
import { SessionsEntity } from './entities/session.entity.js';
import { SessionGuard } from './session.guard.js';
import { CsrfGuard } from './scrf.guard.js';
import { CsrfService } from './csrf.service.js';

const tripId = 'a4e42ba8-5385-4fad-9e03-b240695c7c25';
const token = 'a'.repeat(64);
const tokenHash = createHash('sha256').update(token).digest('hex');

describe('SessionGuard HTTP integration', () => {
  let app: INestApplication<App>;
  let csrf: CsrfService;
  const findOne = vi.fn();
  const getRepository = vi.fn(() => ({ findOne }));
  const trips = {
    getTrips: vi.fn(),
    createTrip: vi.fn(),
    getTripById: vi.fn(),
    updateTrip: vi.fn(),
    deleteTrip: vi.fn(),
    getTripEvents: vi.fn(),
    createTripEvent: vi.fn(),
    getTripEventById: vi.fn(),
    updateTripEvent: vi.fn(),
    deleteTripEvent: vi.fn(),
    reorderTripEvents: vi.fn(),
  };
  const users = { getMe: vi.fn(), updateMe: vi.fn(), updatePassword: vi.fn(), removeMe: vi.fn() };
  const sessions = { login: vi.fn(), register: vi.fn(), logout: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TripsController, UsersController, SessionsController],
      providers: [
        SessionGuard,
        CsrfGuard,
        CsrfService,
        { provide: DataSource, useValue: { getRepository } },
        { provide: TripsService, useValue: trips },
        { provide: UsersService, useValue: users },
        { provide: SessionsService, useValue: sessions },
      ],
    }).compile();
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
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    vi.resetAllMocks();
    getRepository.mockReturnValue({ findOne });
    findOne.mockResolvedValue({ id: 'session-id', userId: 'user-id', tokenHash });
    trips.getTrips.mockResolvedValue({ data: [], meta: { nextCursor: null } });
  });

  it('protects account deletion with session, CSRF and password validation, then clears cookies', async () => {
    await request(app.getHttpServer())
      .delete('/users/me')
      .send({ currentPassword: 'password123' })
      .expect(401);
    await request(app.getHttpServer())
      .delete('/users/me')
      .set('Cookie', `tripper_session=${token}`)
      .send({ currentPassword: 'password123' })
      .expect(403);
    const auth = cookies();
    await request(app.getHttpServer())
      .delete('/users/me')
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({})
      .expect(422);
    expect(users.removeMe).not.toHaveBeenCalled();
    const response = await request(app.getHttpServer())
      .delete('/users/me')
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({ currentPassword: 'password123' })
      .expect(204);
    expect(users.removeMe).toHaveBeenCalledExactlyOnceWith(
      'user-id',
      expect.objectContaining({ id: 'session-id', tokenHash }),
      { currentPassword: 'password123' },
    );
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^tripper_session=;.*Expires=Thu, 01 Jan 1970/),
        expect.stringMatching(/^tripper_csrf=;.*Expires=Thu, 01 Jan 1970/),
      ]),
    );
  });

  function cookies() {
    const entry = csrf.issue();
    return {
      cookie: `tripper_session=${token}; tripper_csrf=${entry.cookieValue}`,
      csrfToken: entry.token,
    };
  }

  it.each(['/trips', `/trips/${tripId}`, `/trips/${tripId}/events`, '/users/me'])(
    'requires a session for %s',
    async (path) => {
      const result = await request(app.getHttpServer()).get(path).expect(401);
      expect(result.body.error.code).toBe('UNAUTHORIZED');
      expect(getRepository).not.toHaveBeenCalled();
    },
  );

  it('rejects malformed, expired or revoked sessions', async () => {
    await request(app.getHttpServer())
      .get('/trips')
      .set('Cookie', 'tripper_session=bad')
      .expect(401);
    expect(findOne).not.toHaveBeenCalled();
    findOne.mockResolvedValue(null);
    await request(app.getHttpServer())
      .get('/trips')
      .set('Cookie', `tripper_session=${token}`)
      .expect(401);
    expect(trips.getTrips).not.toHaveBeenCalled();
  });

  it('looks up the hashed session once without loading the user profile', async () => {
    const now = new Date();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
    try {
      await request(app.getHttpServer())
        .get('/trips')
        .set('Cookie', `tripper_session=${token}`)
        .expect(200);
      expect(getRepository).toHaveBeenCalledExactlyOnceWith(SessionsEntity);
      expect(findOne).toHaveBeenCalledExactlyOnceWith({
        where: { tokenHash, revokedAt: IsNull(), expiresAt: MoreThan(now) },
        select: { id: true, userId: true, tokenHash: true },
      });
      expect(trips.getTrips).toHaveBeenCalledWith('user-id', {});
      expect(users.getMe).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('passes the user id to profile and trip reads and preserves access errors', async () => {
    users.getMe.mockResolvedValue({ id: 'user-id' });
    await request(app.getHttpServer())
      .get('/users/me')
      .set('Cookie', `tripper_session=${token}`)
      .expect(200);
    expect(users.getMe).toHaveBeenCalledExactlyOnceWith('user-id');
    trips.getTripById.mockRejectedValue(new ForbiddenException());
    await request(app.getHttpServer())
      .get(`/trips/${tripId}`)
      .set('Cookie', `tripper_session=${token}`)
      .expect(403);
    expect(trips.getTripById).toHaveBeenCalledWith('user-id', tripId);
  });

  it('keeps CSRF protection for writes', async () => {
    await request(app.getHttpServer())
      .delete(`/trips/${tripId}`)
      .set('Cookie', `tripper_session=${token}`)
      .expect(403);
    expect(trips.deleteTrip).not.toHaveBeenCalled();
    const auth = cookies();
    await request(app.getHttpServer())
      .delete(`/trips/${tripId}`)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .expect(204);
    expect(trips.deleteTrip).toHaveBeenCalledExactlyOnceWith('user-id', tripId);
  });

  it('passes authenticated session identity to password changes and logout', async () => {
    const auth = cookies();
    const body = { currentPassword: 'old-password', newPassword: 'new-password' };
    await request(app.getHttpServer())
      .patch('/users/me/password')
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send(body)
      .expect(204);
    expect(users.updatePassword).toHaveBeenCalledExactlyOnceWith(
      'user-id',
      { id: 'session-id', tokenHash },
      body,
    );
    const response = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .expect(204);
    expect(sessions.logout).toHaveBeenCalledExactlyOnceWith('session-id');
    expect(response.headers['set-cookie']).toHaveLength(2);
  });

  it('keeps csrf, login and registration available without a session', async () => {
    await request(app.getHttpServer()).get('/auth/csrf').expect(200);
    const result = { user: { id: 'new-user' }, sessionToken: token, expiresAt: new Date() };
    sessions.login.mockResolvedValue(result);
    sessions.register.mockResolvedValue(result);
    for (const [path, status] of [
      ['login', 200],
      ['registration', 201],
    ] as const) {
      const entry = csrf.issue();
      await request(app.getHttpServer())
        .post(`/auth/${path}`)
        .set('Cookie', `tripper_csrf=${entry.cookieValue}`)
        .set('X-CSRF-Token', entry.token)
        .send(
          path === 'registration'
            ? { name: 'User', email: 'user@example.com', password: 'password123', accepted: true }
            : { email: 'user@example.com', password: 'password123' },
        )
        .expect(status);
    }
    expect(findOne).not.toHaveBeenCalled();
  });
  it('passes validated event filters and pagination to the service', async () => {
    trips.getTripEvents.mockResolvedValue({ data: [], meta: { nextCursor: null } });
    const result = await request(app.getHttpServer())
      .get(`/trips/${tripId}/events`)
      .set('Cookie', `tripper_session=${token}`)
      .query({ day: '2027-01-01', limit: '20', cursor: 'next-page' })
      .expect(200);
    expect(result.body).toEqual({ data: [], meta: { nextCursor: null } });
    expect(trips.getTripEvents).toHaveBeenCalledExactlyOnceWith('user-id', tripId, {
      day: '2027-01-01',
      limit: 20,
      cursor: 'next-page',
    });
  });

  it('rejects invalid event parameters before calling the service', async () => {
    await request(app.getHttpServer())
      .get('/trips/not-a-uuid/events')
      .set('Cookie', `tripper_session=${token}`)
      .expect(400);
    for (const query of [{ day: '2027-02-30' }, { limit: '101' }, { limit: '1.5' }]) {
      await request(app.getHttpServer())
        .get(`/trips/${tripId}/events`)
        .set('Cookie', `tripper_session=${token}`)
        .query(query)
        .expect(422);
    }
    expect(trips.getTripEvents).not.toHaveBeenCalled();
  });
  it('creates events with authentication, CSRF and body validation', async () => {
    const body = {
      title: ' Walk ',
      startDate: '2027-01-01',
      startTime: '10:00',
      endDate: '2027-01-01',
      endTime: '11:00',
    };
    await request(app.getHttpServer()).post(`/trips/${tripId}/events`).send(body).expect(401);
    await request(app.getHttpServer())
      .post(`/trips/${tripId}/events`)
      .set('Cookie', `tripper_session=${token}`)
      .send(body)
      .expect(403);
    const auth = cookies();
    await request(app.getHttpServer())
      .post(`/trips/${tripId}/events`)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({ ...body, startTime: '25:00' })
      .expect(422);
    expect(trips.createTripEvent).not.toHaveBeenCalled();
    trips.createTripEvent.mockResolvedValue({ data: { id: 'new-event' } });
    const response = await request(app.getHttpServer())
      .post(`/trips/${tripId}/events`)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send(body)
      .expect(201);
    expect(response.body.data.id).toBe('new-event');
    expect(trips.createTripEvent).toHaveBeenCalledExactlyOnceWith('user-id', tripId, {
      ...body,
      title: 'Walk',
    });
  });
  it('reads, patches and deletes a scoped event with the required guards', async () => {
    const eventId = '40000000-0000-4000-8000-000000000001';
    const path = `/trips/${tripId}/events/${eventId}`;
    await request(app.getHttpServer()).get(path).expect(401);
    trips.getTripEventById.mockResolvedValue({ data: { id: eventId } });
    await request(app.getHttpServer())
      .get(path)
      .set('Cookie', `tripper_session=${token}`)
      .expect(200);
    expect(trips.getTripEventById).toHaveBeenCalledExactlyOnceWith('user-id', tripId, eventId);
    await request(app.getHttpServer())
      .patch(path)
      .set('Cookie', `tripper_session=${token}`)
      .send({ title: 'Walk' })
      .expect(403);
    await request(app.getHttpServer())
      .delete(path)
      .set('Cookie', `tripper_session=${token}`)
      .expect(403);
    const auth = cookies();
    await request(app.getHttpServer())
      .patch(path)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({ title: null })
      .expect(422);
    expect(trips.updateTripEvent).not.toHaveBeenCalled();
    trips.updateTripEvent.mockResolvedValue({ data: { id: eventId, placeId: null } });
    await request(app.getHttpServer())
      .patch(path)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({ placeId: null })
      .expect(200);
    expect(trips.updateTripEvent).toHaveBeenCalledExactlyOnceWith('user-id', tripId, eventId, {
      placeId: null,
    });
    const result = await request(app.getHttpServer())
      .delete(path)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .expect(204);
    expect(result.text).toBe('');
    expect(trips.deleteTripEvent).toHaveBeenCalledExactlyOnceWith('user-id', tripId, eventId);
  });

  it('validates both trip and event UUIDs before service calls', async () => {
    for (const path of [
      `/trips/${tripId}/events/bad-id`,
      '/trips/bad-id/events/40000000-0000-4000-8000-000000000001',
    ]) {
      await request(app.getHttpServer())
        .get(path)
        .set('Cookie', `tripper_session=${token}`)
        .expect(400);
    }
    expect(trips.getTripEventById).not.toHaveBeenCalled();
  });
  it('protects day event reordering and validates all event IDs', async () => {
    const path = `/trips/${tripId}/days/2027-01-01/event-order`;
    const body = {
      eventIds: ['40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001'],
    };
    await request(app.getHttpServer()).put(path).send(body).expect(401);
    await request(app.getHttpServer())
      .put(path)
      .set('Cookie', `tripper_session=${token}`)
      .send(body)
      .expect(403);
    const auth = cookies();
    await request(app.getHttpServer())
      .put(path)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send({ eventIds: [body.eventIds[0], body.eventIds[0]] })
      .expect(422);
    expect(trips.reorderTripEvents).not.toHaveBeenCalled();
    trips.reorderTripEvents.mockResolvedValue({ data: [], meta: { nextCursor: null } });
    await request(app.getHttpServer())
      .put(path)
      .set('Cookie', auth.cookie)
      .set('X-CSRF-Token', auth.csrfToken)
      .send(body)
      .expect(200);
    expect(trips.reorderTripEvents).toHaveBeenCalledExactlyOnceWith(
      'user-id',
      tripId,
      '2027-01-01',
      body,
    );
  });
});
