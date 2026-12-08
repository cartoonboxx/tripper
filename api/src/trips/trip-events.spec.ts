import { TripsService } from './trips.service.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import type { DataSource } from 'typeorm';

const tripId = 'a4e42ba8-5385-4fad-9e03-b240695c7c25';
const event = {
  id: '40000000-0000-4000-8000-000000000001',
  tripId,
  title: 'Walk',
  placeId: null,
  placeLabelSnapshot: null,
  startDate: '2027-01-01',
  startTime: '10:00:00',
  endDate: '2027-01-01',
  endTime: '11:00:00',
  description: '',
  photo: '',
};

function fixture(role: string | null = 'viewer', rows: unknown[] = []) {
  const findOne = vi.fn().mockResolvedValue(role ? { role } : null);
  const builder = {
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    take: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue(rows),
  };
  const createQueryBuilder = vi.fn(() => builder);
  const getRepository = vi.fn((entity) =>
    entity === TripMembersEntity ? { findOne } : { createQueryBuilder },
  );
  return {
    service: new TripsService({ getRepository } as unknown as DataSource),
    findOne,
    builder,
    getRepository,
    createQueryBuilder,
  };
}

describe('Trip events', () => {
  it.each(['viewer', 'organizer'])(
    'allows %s to read events and scopes the query to their trip',
    async (role) => {
      const { service, findOne, builder } = fixture(role, [event]);
      const result = await service.getTripEvents('user-id', tripId, {});
      expect(findOne).toHaveBeenCalledExactlyOnceWith({ where: { tripId, userId: 'user-id' } });
      expect(builder.where).toHaveBeenCalledWith('event.tripId = :tripId', { tripId });
      expect(builder.orderBy).toHaveBeenCalledWith('event.startDate', 'ASC');
      expect(builder.addOrderBy.mock.calls).toEqual([
        ['event.startTime', 'ASC'],
        ['event.id', 'ASC'],
      ]);
      expect(builder.take).toHaveBeenCalledWith(51);
      expect(result).toEqual({ data: [event], meta: { nextCursor: null } });
    },
  );

  it('does not query events for a nonmember', async () => {
    const { service, getRepository, createQueryBuilder } = fixture(null);
    await expect(service.getTripEvents('other-user', tripId, {})).rejects.toMatchObject({
      status: 404,
    });
    expect(createQueryBuilder).not.toHaveBeenCalled();
    expect(getRepository).not.toHaveBeenCalledWith(PlanEventsEntity);
  });

  it('returns an empty list for an empty trip', async () => {
    await expect(fixture().service.getTripEvents('user-id', tripId, {})).resolves.toEqual({
      data: [],
      meta: { nextCursor: null },
    });
  });

  it('filters by the exact start day', async () => {
    const { service, builder } = fixture();
    await service.getTripEvents('user-id', tripId, { day: '2027-01-01' });
    expect(builder.andWhere).toHaveBeenCalledWith('event.startDate = :day', { day: '2027-01-01' });
  });

  it('continues after date, time and id and preserves seconds in the cursor', async () => {
    const { service, builder } = fixture('viewer', [
      event,
      { ...event, id: '40000000-0000-4000-8000-000000000002' },
    ]);
    const first = await service.getTripEvents('user-id', tripId, { limit: 1 });
    expect(first.data).toEqual([event]);
    expect(first.meta.nextCursor).toBeTypeOf('string');
    builder.getMany.mockResolvedValue([]);
    const next = await service.getTripEvents('user-id', tripId, {
      limit: 1,
      cursor: first.meta.nextCursor!,
    });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('event.startDate, event.startTime, event.id'),
      { cursorDate: event.startDate, cursorTime: event.startTime, cursorId: event.id },
    );
    expect(next.meta.nextCursor).toBeNull();
  });

  it('rejects malformed or out-of-scope cursors before loading events', async () => {
    const { service, builder } = fixture('viewer', [event, event]);
    const first = await service.getTripEvents('user-id', tripId, {
      limit: 1,
      day: event.startDate,
    });
    builder.getMany.mockClear();
    for (const cursor of [
      '',
      'bad!',
      Buffer.from('{}').toString('base64url'),
      first.meta.nextCursor!,
    ]) {
      await expect(service.getTripEvents('user-id', tripId, { cursor })).rejects.toMatchObject({
        status: 422,
      });
    }
    await expect(
      service.getTripEvents('user-id', 'another-trip', {
        day: event.startDate,
        cursor: first.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect(builder.getMany).not.toHaveBeenCalled();
  });
});
