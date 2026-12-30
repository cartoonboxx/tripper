import { UnprocessableEntityException } from '@nestjs/common';
import { isUUID } from 'class-validator';

export function readCursor(value: string, message = 'Некорректный курсор', maxLength = 1024) {
  if (value.length > maxLength || !/^[A-Za-z0-9_-]+$/.test(value))
    throw new UnprocessableEntityException(message);
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
  } catch {
    throw new UnprocessableEntityException(message);
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('id' in parsed) ||
    typeof parsed.id !== 'string' ||
    !isUUID(parsed.id)
  )
    throw new UnprocessableEntityException(message);
  return parsed as Record<string, unknown> & { id: string };
}

export function filteredCursor(value: string | undefined, filter: Record<string, string | null>) {
  if (value === undefined) return undefined;
  const cursor = readCursor(value);
  for (const [key, expected] of Object.entries(filter)) {
    if (cursor[key] !== expected) throw new UnprocessableEntityException('Некорректный курсор');
  }
  return cursor.id;
}

export function encodeCursor(id: string, filter: Record<string, string | null>) {
  return Buffer.from(JSON.stringify({ id, ...filter })).toString('base64url');
}
