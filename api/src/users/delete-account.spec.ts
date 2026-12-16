import { DataSource } from 'typeorm';
import { UnauthorizedException } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { hashPassword } from './password.js';
import { UsersEntity } from './entities/users.entity.js';
import { SessionsEntity } from '../sessions/entities/session.entity.js';
import { TripsEntity } from '../trips/entities/trips.entity.js';
import { CategoriesEntity } from '../categories/entities/category.entity.js';
import { ExpensesEntity } from '../trips/entities/expense.entity.js';

const session = { id: 'session', tokenHash: 'hash' };

describe('account deletion', () => {
  const manager = { findOne: vi.fn(), find: vi.fn(), delete: vi.fn(), update: vi.fn() };
  const transaction = vi.fn(async (callback) => callback(manager));
  const service = new UsersService({ transaction } as unknown as DataSource);

  beforeEach(async () => {
    vi.clearAllMocks();
    const passwordHash = await hashPassword('correct-password');
    manager.findOne.mockImplementation(async (entity) => {
      if (entity === UsersEntity) return { id: 'user', passwordHash };
      if (entity === SessionsEntity) return session;
      return null;
    });
    manager.find.mockResolvedValue([{ id: 'category' }]);
  });

  it('rejects an incorrect password without deleting data', async () => {
    await expect(
      service.removeMe('user', session, { currentPassword: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('rejects a revoked session without deleting data', async () => {
    manager.findOne.mockResolvedValueOnce({ id: 'user' }).mockResolvedValueOnce(null);
    await expect(
      service.removeMe('user', session, { currentPassword: 'correct-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('removes owned data in one transaction and detaches categories from surviving expenses', async () => {
    await service.removeMe('user', session, { currentPassword: 'correct-password' });
    expect(transaction).toHaveBeenCalledOnce();
    expect(manager.delete).toHaveBeenCalledWith(TripsEntity, { createdById: 'user' });
    expect(manager.update).toHaveBeenCalledWith(
      ExpensesEntity,
      { categoryId: 'category' },
      { categoryId: null },
    );
    expect(manager.delete).toHaveBeenCalledWith(CategoriesEntity, { ownerId: 'user' });
    expect(manager.delete).toHaveBeenLastCalledWith(UsersEntity, { id: 'user' });
  });
});
