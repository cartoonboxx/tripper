import { ValidationPipe } from '@nestjs/common';
import { CreatePlaceDto } from './create-place.dto.js';

const valid = {
  name: ' Museum ',
  categoryId: '550e8400-e29b-41d4-a716-446655440000',
  address: ' Main Street ',
  latitude: '55.755800',
  longitude: '37.617300',
  description: '',
};
const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
const transform = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: CreatePlaceDto });

describe('CreatePlaceDto', () => {
  it('trims text and preserves string coordinates', async () => {
    expect(await transform(valid)).toMatchObject({
      ...valid,
      name: 'Museum',
      address: 'Main Street',
    });
  });

  it.each([
    { name: ' ' },
    { name: 'a'.repeat(161) },
    { categoryId: 'invalid' },
    { address: 'a'.repeat(501) },
    { latitude: '90.000001' },
    { latitude: '-90.000001' },
    { longitude: '180.000001' },
    { longitude: '-180.000001' },
    { latitude: 55 },
    { longitude: null },
    { description: 123 },
    { description: undefined },
  ])('rejects invalid input: %j', async (patch) => {
    await expect(transform({ ...valid, ...patch })).rejects.toThrow();
  });

  it('accepts coordinate boundaries', async () => {
    await expect(transform({ ...valid, latitude: '-90', longitude: '180' })).resolves.toBeDefined();
  });
});
