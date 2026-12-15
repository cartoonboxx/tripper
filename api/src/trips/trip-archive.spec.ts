import { ValidationPipe } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { TripsService } from './trips.service.js';
import { UpdateTripDto } from './dto/update-trip.dto.js';

const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
it.each([true, false])('accepts archive state %s', async (archived) => {
  await expect(
    pipe.transform({ archived }, { type: 'body', metatype: UpdateTripDto }),
  ).resolves.toMatchObject({ archived });
});
it.each([null, 'false', 0])('rejects invalid archive state %s', async (archived) => {
  await expect(
    pipe.transform({ archived }, { type: 'body', metatype: UpdateTripDto }),
  ).rejects.toThrow();
});

function fixture(role = 'organizer') {
  const trip = {
    id: 'trip',
    name: 'Рим',
    startDate: '2020-01-01',
    endDate: '2020-01-03',
    archived: false,
  };
  const manager = {
    findOne: vi.fn().mockResolvedValueOnce(trip).mockResolvedValueOnce({ role }),
    save: vi.fn(async (value) => value),
    delete: vi.fn(),
  };
  const source = { transaction: vi.fn(async (work) => work(manager)) };
  return { service: new TripsService(source as unknown as DataSource), manager };
}
it.each([true, false])('persists archive state %s independently of dates', async (archived) => {
  const { service, manager } = fixture();
  const result = await service.updateTrip('user', 'trip', { archived });
  expect(result.data).toMatchObject({ archived, startDate: '2020-01-01', endDate: '2020-01-03' });
  expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ archived }));
});
it('denies viewers archive changes', async () => {
  const { service, manager } = fixture('viewer');
  await expect(service.updateTrip('user', 'trip', { archived: true })).rejects.toMatchObject({
    status: 403,
  });
  expect(manager.save).not.toHaveBeenCalled();
});
it('deletes a trip for its organizer', async () => {
  const { service, manager } = fixture();
  await service.deleteTrip('user', 'trip');
  expect(manager.delete).toHaveBeenCalledWith(expect.anything(), 'trip');
});
