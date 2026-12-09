import { ValidationPipe } from '@nestjs/common';
import { UpdatePlaceDto } from './update-place.dto.js';

const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
const transform = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: UpdatePlaceDto });

describe('UpdatePlaceDto', () => {
  it('accepts partial updates', async () => {
    await expect(transform({ name: ' Updated ' })).resolves.toMatchObject({ name: 'Updated' });
    await expect(transform({})).resolves.toBeDefined();
  });
  it.each(['name', 'categoryId', 'address', 'latitude', 'longitude', 'description'])(
    'rejects null for %s',
    async (key) => {
      await expect(transform({ [key]: null })).rejects.toThrow();
    },
  );
  it('rejects owner reassignment', async () => {
    await expect(transform({ ownerId: 'other-user' })).rejects.toThrow();
  });
});
