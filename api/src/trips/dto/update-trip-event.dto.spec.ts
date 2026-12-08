import { ValidationPipe } from '@nestjs/common';
import { UpdateTripEventDto } from './update-trip-event.dto.js';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: UpdateTripEventDto });
describe('UpdateTripEventDto', () => {
  it('accepts partial updates and explicit place clearing', async () => {
    await expect(transform({ title: ' Walk ' })).resolves.toMatchObject({ title: 'Walk' });
    await expect(transform({ placeId: null, placeLabelSnapshot: null })).resolves.toMatchObject({
      placeId: null,
    });
    await expect(transform({})).resolves.toBeInstanceOf(UpdateTripEventDto);
  });
  it.each([
    { title: null },
    { title: '  ' },
    { startDate: null },
    { startTime: null },
    { endTime: '25:00' },
    { photo: null },
    { tripId: 'other-trip' },
  ])('rejects invalid patches: %j', async (body) => {
    await expect(transform(body)).rejects.toMatchObject({ status: 422 });
  });
});
