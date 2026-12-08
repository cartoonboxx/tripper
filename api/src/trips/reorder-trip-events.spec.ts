import { TripsService } from './trips.service.js';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import type { DataSource } from 'typeorm';
const firstId = '40000000-0000-4000-8000-000000000001';
const secondId = '40000000-0000-4000-8000-000000000002';
const day = '2027-01-01';
function fixture(role: string | null = 'organizer') {
  const events = [
    {
      id: firstId,
      tripId: 'trip-id',
      title: 'First',
      startDate: day,
      startTime: '10:00:00',
      endDate: day,
      endTime: '11:00:00',
      placeId: 'garden',
      photo: '/first.jpg',
    },
    {
      id: secondId,
      tripId: 'trip-id',
      title: 'Second',
      startDate: day,
      startTime: '23:30:00',
      endDate: '2027-01-02',
      endTime: '00:30:00',
      placeId: null,
      photo: '',
    },
  ];
  const builder = {
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    setLock: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue(events),
  };
  const manager = {
    findOne: vi.fn(async (entity) =>
      entity === TripsEntity ? { startDate: day, endDate: '2027-01-03' } : role ? { role } : null,
    ),
    getRepository: vi.fn(() => ({ createQueryBuilder: () => builder })),
    save: vi.fn(async (value) => value),
  };
  const db = { transaction: vi.fn(async (callback) => callback(manager)) };
  return { service: new TripsService(db as unknown as DataSource), manager, builder, events };
}
describe('Reorder trip events', () => {
  it('moves complete time slots including overnight ends, preserving event contents', async () => {
    const { service, manager, builder } = fixture();
    const result = await service.reorderTripEvents('user-id', 'trip-id', day, {
      eventIds: [secondId, firstId],
    });
    expect(result.data).toMatchObject([
      {
        id: secondId,
        title: 'Second',
        startTime: '10:00:00',
        endDate: day,
        endTime: '11:00:00',
        placeId: null,
      },
      {
        id: firstId,
        title: 'First',
        startTime: '23:30:00',
        endDate: '2027-01-02',
        endTime: '00:30:00',
        placeId: 'garden',
        photo: '/first.jpg',
      },
    ]);
    expect(result.meta.nextCursor).toBeNull();
    expect(manager.save).toHaveBeenCalledExactlyOnceWith(result.data);
    expect(manager.findOne).toHaveBeenCalledWith(TripMembersEntity, {
      where: { tripId: 'trip-id', userId: 'user-id' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.getRepository).toHaveBeenCalledWith(PlanEventsEntity);
    expect(builder.where).toHaveBeenCalledWith('event.tripId = :tripId', { tripId: 'trip-id' });
    expect(builder.andWhere).toHaveBeenCalledWith('event.startDate = :day', { day });
    expect(builder.setLock).toHaveBeenCalledWith('pessimistic_write');
  });
  it.each([
    [null, 404],
    ['viewer', 403],
  ])('rejects unauthorized membership %s', async (role, status) => {
    const { service, manager } = fixture(role as string | null);
    await expect(
      service.reorderTripEvents('user-id', 'trip-id', day, { eventIds: [secondId, firstId] }),
    ).rejects.toMatchObject({ status });
    expect(manager.getRepository).not.toHaveBeenCalled();
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each(['2027-02-30', '2027-01-01T10:00:00Z', '2026-12-31', '2027-01-04'])(
    'rejects invalid day %s',
    async (value) => {
      const { service, manager } = fixture();
      await expect(
        service.reorderTripEvents('user-id', 'trip-id', value, { eventIds: [secondId, firstId] }),
      ).rejects.toMatchObject({ status: 422 });
      expect(manager.save).not.toHaveBeenCalled();
    },
  );
  it.each([
    [firstId],
    [firstId, firstId],
    [firstId, 'foreign-event'],
    [firstId, secondId, 'new-event'],
  ])('rejects stale or foreign event sets: %j', async (...eventIds) => {
    const { service, manager } = fixture();
    await expect(
      service.reorderTripEvents('user-id', 'trip-id', day, { eventIds }),
    ).rejects.toMatchObject({ status: 409 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('accepts repeating the same order', async () => {
    const { service, events } = fixture();
    await expect(
      service.reorderTripEvents('user-id', 'trip-id', day, { eventIds: [firstId, secondId] }),
    ).resolves.toMatchObject({ data: events });
  });
  it('rejects an order that cannot be represented by identical start times', async () => {
    const { service, events, manager } = fixture();
    events[1]!.startTime = events[0]!.startTime;
    await expect(
      service.reorderTripEvents('user-id', 'trip-id', day, { eventIds: [secondId, firstId] }),
    ).rejects.toMatchObject({ status: 409 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('propagates save failures for transaction rollback', async () => {
    const { service, manager } = fixture();
    const error = new Error('database unavailable');
    manager.save.mockRejectedValueOnce(error);
    await expect(
      service.reorderTripEvents('user-id', 'trip-id', day, { eventIds: [secondId, firstId] }),
    ).rejects.toBe(error);
  });
});
