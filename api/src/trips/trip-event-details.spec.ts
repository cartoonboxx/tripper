import { TripsService } from './trips.service.js';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { PlacesEntity } from '../places/entities/place.entity.js';
import type { DataSource } from 'typeorm';

const original = {
  id: 'event-id',
  tripId: 'trip-id',
  title: 'Walk',
  startDate: '2027-01-01',
  startTime: '10:00',
  endDate: '2027-01-01',
  endTime: '11:00',
  placeId: 'old-place',
  placeLabelSnapshot: 'Garden',
  photo: '/event.jpg',
  description: 'Notes',
};
function fixture(role: string | null = 'organizer', exists = true, placeOwner = 'user-id') {
  const event = { ...original };
  const findOne = vi.fn(async (entity, options) => {
    if (entity === TripsEntity) return { startDate: '2027-01-01', endDate: '2027-01-03' };
    if (entity === TripMembersEntity) return role ? { role } : null;
    if (entity === PlanEventsEntity) return options.where.id && exists ? event : null;
    if (entity === PlacesEntity) return { id: 'new-place', name: 'Museum', ownerId: placeOwner };
    return null;
  });
  const manager = { findOne, save: vi.fn(async (value) => value), delete: vi.fn() };
  const db = {
    transaction: vi.fn(async (callback) => callback(manager)),
    getRepository: vi.fn((entity) => ({ findOne: (options: unknown) => findOne(entity, options) })),
  };
  return { service: new TripsService(db as unknown as DataSource), manager, event };
}
describe('Trip event details', () => {
  it('allows a viewer to read a scoped event', async () => {
    const { service, manager } = fixture('viewer');
    await expect(service.getTripEventById('user-id', 'trip-id', 'event-id')).resolves.toEqual({
      data: original,
    });
    expect(manager.findOne).toHaveBeenLastCalledWith(PlanEventsEntity, {
      where: { id: 'event-id', tripId: 'trip-id' },
    });
  });
  it('returns 404 for nonmembers and missing or differently scoped events', async () => {
    for (const [role, exists] of [
      [null, true],
      ['viewer', false],
    ] as const) {
      await expect(
        fixture(role, exists).service.getTripEventById('user-id', 'trip-id', 'event-id'),
      ).rejects.toMatchObject({ status: 404 });
    }
  });
  it.each(['patch', 'delete'])(
    'denies viewers and nonmembers the %s operation',
    async (operation) => {
      for (const [role, status] of [
        ['viewer', 403],
        [null, 404],
      ] as const) {
        const { service, manager } = fixture(role);
        const result =
          operation === 'patch'
            ? service.updateTripEvent('user-id', 'trip-id', 'event-id', {})
            : service.deleteTripEvent('user-id', 'trip-id', 'event-id');
        await expect(result).rejects.toMatchObject({ status });
        expect(manager.save).not.toHaveBeenCalled();
        expect(manager.delete).not.toHaveBeenCalled();
      }
    },
  );
  it('patches only supplied fields', async () => {
    const { service } = fixture();
    await expect(
      service.updateTripEvent('user-id', 'trip-id', 'event-id', { title: 'New title' }),
    ).resolves.toEqual({ data: { ...original, title: 'New title' } });
  });
  it.each([
    { startTime: '12:00' },
    { endTime: '10:00:00' },
    { endDate: '2027-01-04' },
    { startDate: '2026-12-31' },
  ])('validates the final range: %j', async (patch) => {
    const { service, manager } = fixture();
    await expect(
      service.updateTripEvent('user-id', 'trip-id', 'event-id', patch),
    ).rejects.toMatchObject({ status: 422 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('detaches a place and its label without deleting the library place or event photo', async () => {
    const { service, manager } = fixture();
    const result = await service.updateTripEvent('user-id', 'trip-id', 'event-id', {
      placeId: null,
    });
    expect(result.data).toMatchObject({
      placeId: null,
      placeLabelSnapshot: null,
      photo: original.photo,
    });
    expect(manager.delete).not.toHaveBeenCalled();
  });
  it('updates the place snapshot on replacement', async () => {
    const result = await fixture().service.updateTripEvent('user-id', 'trip-id', 'event-id', {
      placeId: 'new-place',
    });
    expect(result.data).toMatchObject({
      placeId: 'new-place',
      placeLabelSnapshot: 'Museum',
      photo: original.photo,
    });
  });
  it('hides private places from other users', async () => {
    const { service, manager } = fixture('organizer', true, 'other-user');
    await expect(
      service.updateTripEvent('user-id', 'trip-id', 'event-id', { placeId: 'new-place' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('returns 404 for a missing event on both writes', async () => {
    await expect(
      fixture('organizer', false).service.updateTripEvent('user-id', 'trip-id', 'missing', {}),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      fixture('organizer', false).service.deleteTripEvent('user-id', 'trip-id', 'missing'),
    ).rejects.toMatchObject({ status: 404 });
  });
  it('deletes only the scoped event', async () => {
    const { service, manager } = fixture();
    await service.deleteTripEvent('user-id', 'trip-id', 'event-id');
    expect(manager.delete).toHaveBeenCalledExactlyOnceWith(PlanEventsEntity, {
      id: 'event-id',
      tripId: 'trip-id',
    });
    expect(manager.save).not.toHaveBeenCalled();
  });
});
