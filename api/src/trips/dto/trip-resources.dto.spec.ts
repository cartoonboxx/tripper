import { ValidationPipe } from '@nestjs/common';
import type { Type } from '@nestjs/common';
import { CreateTripExpenseDto, UpdateTripExpenseDto } from './trip-expense.dto.js';
import { CreateTripInvitationDto } from './create-trip-invitation.dto.js';
import { moneyCents, formatMoney, idCursor, nextIdCursor } from '../utils.js';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  errorHttpStatusCode: 422,
});
const transform = (metatype: Type, body: unknown) =>
  pipe.transform(body, { type: 'body', metatype });
describe('Trip resource validation', () => {
  it('accepts expense creation and nullable category patches', async () => {
    await expect(
      transform(CreateTripExpenseDto, { title: ' Ticket ', amount: '12.30' }),
    ).resolves.toMatchObject({ title: 'Ticket', amount: '12.30' });
    await expect(transform(UpdateTripExpenseDto, { categoryId: null })).resolves.toMatchObject({
      categoryId: null,
    });
  });
  it.each(['0', '0.00', '-1', 'NaN', '1e3', '1.001', '1000000000000.00'])(
    'rejects invalid money %s',
    async (amount) => {
      await expect(
        transform(CreateTripExpenseDto, { title: 'Ticket', amount }),
      ).rejects.toMatchObject({ status: 422 });
    },
  );
  it('rejects null required fields in patches and unsupported currencies', async () => {
    await expect(transform(UpdateTripExpenseDto, { amount: null })).rejects.toMatchObject({
      status: 422,
    });
    await expect(transform(UpdateTripExpenseDto, { currency: 'USD' })).rejects.toMatchObject({
      status: 422,
    });
  });
  it('validates invitation limits and explicit timezones', async () => {
    await expect(
      transform(CreateTripInvitationDto, { expiresAt: '2027-01-01T10:00:00Z', maxUses: 100 }),
    ).resolves.toBeInstanceOf(CreateTripInvitationDto);
    for (const body of [
      { expiresAt: '2027-01-01', maxUses: 1 },
      { expiresAt: '2027-01-01T10:00:00Z', maxUses: 101 },
    ]) {
      await expect(transform(CreateTripInvitationDto, body)).rejects.toMatchObject({ status: 422 });
    }
  });
  it('sums amounts exactly above floating point integer precision', () => {
    expect(formatMoney(moneyCents('999999999999.99') * 1000n + moneyCents('0.01'))).toBe(
      '999999999999990.01',
    );
  });
  it('binds list cursors to their trip, resource and category', () => {
    const id = '40000000-0000-4000-8000-000000000001';
    const value = nextIdCursor(id, 'expenses:trip:category');
    expect(idCursor(value, 'expenses:trip:category')).toBe(id);
    expect(() => idCursor(value, 'members:trip')).toThrow();
  });
});
