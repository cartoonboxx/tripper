import { createHash } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { SessionsService } from './sessions.service.js';
import { SessionsEntity } from './entities/session.entity.js';

describe('SessionsService.logout', () => {
  const token = 'ab'.repeat(32);
  const update = vi.fn();
  const getRepository = vi.fn(() => ({ update }));
  let service: SessionsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SessionsService({ getRepository } as unknown as DataSource);
  });

  it('revokes only the active, unexpired session using its token hash', async () => {
    update.mockResolvedValue({ affected: 1 });
    await service.logout(token);
    expect(getRepository).toHaveBeenCalledWith(SessionsEntity);
    const now = update.mock.calls[0]![1].revokedAt as Date;
    expect(update).toHaveBeenCalledWith(
      {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        revokedAt: IsNull(),
        expiresAt: MoreThan(now),
      },
      { revokedAt: now },
    );
  });

  it.each([undefined, null, '', 'invalid', ['ab']])('rejects invalid cookie %j', async (value) => {
    await expect(service.logout(value)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects unknown, expired or already revoked sessions', async () => {
    update.mockResolvedValue({ affected: 0 });
    await expect(service.logout(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('propagates database failures', async () => {
    const error = new Error('database unavailable');
    update.mockRejectedValue(error);
    await expect(service.logout(token)).rejects.toBe(error);
  });
});
