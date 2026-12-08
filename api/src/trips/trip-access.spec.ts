import { TripsService } from './trips.service.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import type { DataSource } from 'typeorm';

const tripId = 'trip-id';

describe('TripsService authenticated user access', () => {
  function fixture(role: string | null = 'organizer') {
    const member = role ? { role, trip: { id: tripId } } : null;
    const findOne = vi.fn().mockResolvedValue(member);
    const manager = {
      findOne: vi
        .fn()
        .mockResolvedValueOnce({ id: tripId, startDate: '2027-01-01', endDate: '2027-01-02' })
        .mockResolvedValueOnce(member),
      save: vi.fn(async (value) => value),
      delete: vi.fn(),
    };
    const db = {
      getRepository: vi.fn(() => ({ findOne })),
      transaction: vi.fn(async (callback) => callback(manager)),
    };
    return { service: new TripsService(db as unknown as DataSource), manager, findOne };
  }

  it('only reads a trip through the authenticated membership', async () => {
    const { service, findOne } = fixture();
    await service.getTripById('user-id', tripId);
    expect(findOne).toHaveBeenCalledExactlyOnceWith({
      where: { tripId, userId: 'user-id' },
      relations: { trip: true },
    });
  });

  it('hides a trip from nonmembers', async () => {
    const { service } = fixture(null);
    await expect(service.getTripById('other-user', tripId)).rejects.toMatchObject({ status: 404 });
  });

  it.each(['update', 'delete'])('denies a viewer the %s operation', async (operation) => {
    const { service, manager } = fixture('viewer');
    const promise =
      operation === 'update'
        ? service.updateTrip('user-id', tripId, {})
        : service.deleteTrip('user-id', tripId);
    await expect(promise).rejects.toMatchObject({ status: 403 });
    expect(manager.findOne).toHaveBeenLastCalledWith(TripMembersEntity, {
      where: { tripId, userId: 'user-id' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
  });
});
