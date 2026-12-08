import { TripsService } from './trips.service.js';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { PlacesEntity } from '../places/entities/place.entity.js';
import type { DataSource } from 'typeorm';

const dto = {
  title: 'Walk',
  startDate: '2027-01-01',
  startTime: '10:00',
  endDate: '2027-01-01',
  endTime: '11:00',
};
function fixture(role: string | null = 'organizer', ownerId = 'user-id', shared = false) {
  const findOne = vi.fn(async (entity) => {
    if (entity === TripsEntity) return { startDate: '2027-01-01', endDate: '2027-01-03' };
    if (entity === TripMembersEntity) return role ? { role } : null;
    if (entity === PlacesEntity) return { id: 'place-id', name: 'Garden', ownerId };
    if (entity === PlanEventsEntity) return shared ? { id: 'existing-event' } : null;
    return null;
  });
  const manager = {
    findOne,
    create: vi.fn((_entity, values) => values),
    save: vi.fn(async (values) => ({ id: 'event-id', ...values })),
  };
  const db = { transaction: vi.fn(async (callback) => callback(manager)) };
  return { service: new TripsService(db as unknown as DataSource), manager };
}
describe('Create trip event', () => {
  it('creates an event without a place using explicit fields and defaults', async () => {
    const { service, manager } = fixture();
    const result = await service.createTripEvent('user-id', 'trip-id', dto);
    expect(result.data).toEqual({
      id: 'event-id',
      tripId: 'trip-id',
      ...dto,
      placeId: null,
      placeLabelSnapshot: null,
      description: '',
      photo: '',
    });
    expect(manager.findOne).toHaveBeenCalledWith(TripMembersEntity, {
      where: { tripId: 'trip-id', userId: 'user-id' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.save).toHaveBeenCalledOnce();
  });
  it.each([
    [null, 404],
    ['viewer', 403],
  ])('denies access for %s', async (role, status) => {
    const { service, manager } = fixture(role as string | null);
    await expect(service.createTripEvent('user-id', 'trip-id', dto)).rejects.toMatchObject({
      status,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each([
    { endTime: '10:00:00.000000' },
    { endTime: '09:59' },
    { startDate: '2026-12-31' },
    { endDate: '2027-01-04' },
    { startDate: '2027-01-02', endDate: '2027-01-01' },
  ])('rejects invalid event ranges: %j', async (patch) => {
    const { service, manager } = fixture();
    await expect(
      service.createTripEvent('user-id', 'trip-id', { ...dto, ...patch }),
    ).rejects.toMatchObject({ status: 422 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each([
    { startTime: '23:30', endDate: '2027-01-02', endTime: '00:30' },
    { startTime: '10:00', endTime: '10:00:00.000001' },
  ])('accepts valid overnight or fractional intervals: %j', async (patch) => {
    await expect(
      fixture().service.createTripEvent('user-id', 'trip-id', { ...dto, ...patch }),
    ).resolves.toHaveProperty('data.id');
  });
  it('links an owned place and snapshots its name without copying its photo', async () => {
    const { service } = fixture();
    const result = await service.createTripEvent('user-id', 'trip-id', {
      ...dto,
      placeId: 'place-id',
      photo: '/event.jpg',
    });
    expect(result.data).toMatchObject({
      placeId: 'place-id',
      placeLabelSnapshot: 'Garden',
      photo: '/event.jpg',
    });
  });
  it('allows a place already used by an event of the same trip', async () => {
    await expect(
      fixture('organizer', 'other-user', true).service.createTripEvent('user-id', 'trip-id', {
        ...dto,
        placeId: 'place-id',
      }),
    ).resolves.toHaveProperty('data.placeId', 'place-id');
  });
  it("hides another user's private place", async () => {
    const { service, manager } = fixture('organizer', 'other-user');
    await expect(
      service.createTripEvent('user-id', 'trip-id', { ...dto, placeId: 'place-id' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(manager.findOne).toHaveBeenCalledWith(PlanEventsEntity, {
      where: { tripId: 'trip-id', placeId: 'place-id' },
    });
    expect(manager.save).not.toHaveBeenCalled();
  });
});
