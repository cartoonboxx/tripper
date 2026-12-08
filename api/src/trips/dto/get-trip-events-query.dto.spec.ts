import { ValidationPipe } from '@nestjs/common';
import { GetTripEventsQueryDto } from './get-trip-events-query.dto.js';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (value: unknown) =>
  pipe.transform(value, { type: 'query', metatype: GetTripEventsQueryDto });

describe('GetTripEventsQueryDto', () => {
  it('accepts omitted parameters and transforms the limit', async () => {
    await expect(transform({})).resolves.toBeInstanceOf(GetTripEventsQueryDto);
    await expect(transform({ limit: '100', day: '2028-02-29' })).resolves.toMatchObject({
      limit: 100,
      day: '2028-02-29',
    });
  });
  it.each([
    { day: '2027-02-29' },
    { day: '2027-01-01T10:00:00Z' },
    { day: ['2027-01-01'] },
    { limit: '0' },
    { limit: '101' },
    { limit: '1.5' },
    { limit: 'bad' },
    { cursor: ['a', 'b'] },
    { cursor: 'a'.repeat(1025) },
    { unknown: 'value' },
  ])('rejects invalid queries: %j', async (value) => {
    await expect(transform(value)).rejects.toMatchObject({ status: 422 });
  });
});
