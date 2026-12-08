import { ValidationPipe } from '@nestjs/common';
import { ReorderTripEventsDto } from './reorder-trip-events.dto.js';
const first = '40000000-0000-4000-8000-000000000001';
const second = '40000000-0000-4000-8000-000000000002';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: ReorderTripEventsDto });
describe('ReorderTripEventsDto', () => {
  it('accepts a list of distinct event UUIDs', async () => {
    await expect(transform({ eventIds: [first, second] })).resolves.toMatchObject({
      eventIds: [first, second],
    });
  });
  it.each([
    {},
    { eventIds: null },
    { eventIds: first },
    { eventIds: [] },
    { eventIds: [first] },
    { eventIds: [first, first] },
    { eventIds: [first, 'bad'] },
    { eventIds: [first, second], tripId: 'injected' },
  ])('rejects invalid input: %j', async (body) => {
    await expect(transform(body)).rejects.toMatchObject({ status: 422 });
  });
});
