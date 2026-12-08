import { ValidationPipe } from '@nestjs/common';
import { BaseTripDto } from './base-trip-dto.dto.js';
const valid = {
  name: ' Italy ',
  country: ' Italy ',
  startDate: '2027-01-01',
  endDate: '2027-01-02',
};
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (body: unknown) => pipe.transform(body, { type: 'body', metatype: BaseTripDto });
describe('BaseTripDto validation', () => {
  it('trims names and countries', async () => {
    expect(await transform(valid)).toMatchObject({ name: 'Italy', country: 'Italy' });
  });
  it.each([
    { name: 123 },
    { name: null },
    { name: '  ' },
    { country: '  ' },
    { name: 'a'.repeat(161) },
    { country: 'a'.repeat(161) },
    { startDate: '2027-02-30' },
    { endDate: '2027-01-02T12:00:00Z' },
  ])('rejects invalid input with 422: %j', async (patch) => {
    await expect(transform({ ...valid, ...patch })).rejects.toMatchObject({ status: 422 });
  });
});
