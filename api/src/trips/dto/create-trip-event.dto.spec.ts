import { ValidationPipe } from '@nestjs/common';
import { CreateTripEventDto } from './create-trip-event.dto.js';
const dto = {
  title: ' Walk ',
  startDate: '2027-01-01',
  startTime: '10:00',
  endDate: '2027-01-01',
  endTime: '11:00',
};
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: CreateTripEventDto });
describe('CreateTripEventDto', () => {
  it('trims titles and accepts nullable place fields and fractional seconds', async () => {
    await expect(
      transform({ ...dto, placeId: null, placeLabelSnapshot: null, endTime: '11:00:00.123456' }),
    ).resolves.toMatchObject({ title: 'Walk', placeId: null });
  });
  it.each([
    { title: '  ' },
    { title: 123 },
    { title: 'a'.repeat(161) },
    { title: null },
    { startDate: '2027-02-30' },
    { endDate: '2027-01-01T10:00:00Z' },
    { startTime: '24:00' },
    { startTime: '10:60' },
    { endTime: '11:00Z' },
    { placeId: 'invalid' },
    { placeLabelSnapshot: 'a'.repeat(501) },
    { description: null },
    { photo: null },
    { tripId: 'injected-trip' },
  ])('rejects invalid input: %j', async (patch) => {
    await expect(transform({ ...dto, ...patch })).rejects.toMatchObject({ status: 422 });
  });
});
