import { UnprocessableEntityException } from '@nestjs/common';
import { encodeCursor, filteredCursor } from './cursor.js';

const id = 'fc8f6dfd-e0cb-43dc-9230-524bb7597e12';

describe('Filtered pagination', () => {
  it.each<Record<string, string | null>>([
    { domain: 'places' },
    { tripId: null },
    { tripId: id },
    { scope: 'members:trip' },
  ])('preserves existing cursor format for %j', (filter) => {
    const legacy = Buffer.from(JSON.stringify({ id, ...filter })).toString('base64url');
    expect(encodeCursor(id, filter)).toBe(legacy);
    expect(filteredCursor(legacy, filter)).toBe(id);
  });
  it('rejects a cursor from another list or another trip', () => {
    const cursor = encodeCursor(id, { tripId: null });
    expect(() => filteredCursor(cursor, { domain: null })).toThrow(UnprocessableEntityException);
    expect(() => filteredCursor(cursor, { tripId: id })).toThrow(UnprocessableEntityException);
  });
});
