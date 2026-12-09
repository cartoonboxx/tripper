import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import { TripInvitationsService } from './trip-invitations.service.js';
import { InvitationsEntity } from '../users/entities/invitation.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';

const token = 'a'.repeat(64);
const trip = {
  id: 'trip',
  createdById: 'owner',
  name: 'Rome',
  country: 'Italy',
  startDate: '2027-01-01',
  endDate: '2027-01-05',
  notes: 'private',
  photo: '',
};
function fixture() {
  const invitation = {
    id: 'invite',
    tripId: trip.id,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 60000),
    revokedAt: null,
    maxUses: 1,
    useCount: 0,
    trip,
  };
  const repo = { findOne: vi.fn().mockResolvedValue(invitation) };
  const manager = {
    findOne: vi
      .fn()
      .mockResolvedValueOnce(trip)
      .mockResolvedValueOnce(invitation)
      .mockResolvedValueOnce(null),
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn(async (value: unknown) => value),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const source = {
    getRepository: vi.fn().mockReturnValue(repo),
    transaction: vi.fn((work: (manager: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
    ),
  };
  const service = new TripInvitationsService(source as unknown as DataSource, new ConfigService());
  return { service, repo, manager, invitation, source };
}

describe('Invitation preview and acceptance', () => {
  it('previews only public trip fields', async () => {
    const { service, repo, invitation } = fixture();
    await expect(service.preview(token)).resolves.toEqual({
      data: {
        trip: {
          name: trip.name,
          country: trip.country,
          startDate: trip.startDate,
          endDate: trip.endDate,
        },
        role: 'viewer',
        expiresAt: invitation.expiresAt,
      },
    });
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { tokenHash: createHash('sha256').update(token).digest('hex') },
      relations: { trip: true },
    });
  });
  it.each(['invalid', '', 'A'.repeat(64), 'a'.repeat(63)])(
    'rejects malformed token %s before querying',
    async (value) => {
      const { service, repo } = fixture();
      await expect(service.preview(value)).rejects.toMatchObject({ status: 404 });
      await expect(service.accept('user', value)).rejects.toMatchObject({ status: 404 });
      expect(repo.findOne).not.toHaveBeenCalled();
    },
  );
  it.each(['missing', 'revoked', 'expired', 'exhausted'])('rejects %s previews', async (state) => {
    const { service, invitation, repo } = fixture();
    repo.findOne.mockResolvedValue(
      state === 'missing'
        ? null
        : {
            ...invitation,
            ...(state === 'revoked' ? { revokedAt: new Date() } : {}),
            ...(state === 'expired' ? { expiresAt: new Date(0) } : {}),
            ...(state === 'exhausted' ? { useCount: 1 } : {}),
          },
    );
    await expect(service.preview(token)).rejects.toMatchObject({ status: 404 });
  });
  it('adds a new viewer and increments usage under locks', async () => {
    const { service, manager, invitation } = fixture();
    await expect(service.accept('user', token)).resolves.toEqual({
      data: { ...trip, role: 'viewer' },
    });
    expect(manager.create).toHaveBeenCalledWith(TripMembersEntity, {
      tripId: trip.id,
      userId: 'user',
      role: 'viewer',
    });
    expect(manager.update).toHaveBeenCalledWith(InvitationsEntity, invitation.id, { useCount: 1 });
    expect(manager.findOne.mock.calls[0][1].lock).toEqual({ mode: 'pessimistic_write' });
    expect(manager.findOne.mock.calls[1][1].lock).toEqual({ mode: 'pessimistic_write' });
  });
  it.each(['viewer', 'organizer'])(
    'preserves existing %s membership without using the limit',
    async (role) => {
      const { service, manager, invitation } = fixture();
      invitation.useCount = 1;
      manager.findOne
        .mockReset()
        .mockResolvedValueOnce(trip)
        .mockResolvedValueOnce(invitation)
        .mockResolvedValueOnce({ role });
      await expect(service.accept('user', token)).resolves.toMatchObject({ data: { role } });
      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.update).not.toHaveBeenCalled();
    },
  );
  it('returns 410 for new members after the limit is exhausted', async () => {
    const { service, invitation, manager } = fixture();
    invitation.useCount = 1;
    await expect(service.accept('user', token)).rejects.toMatchObject({ status: 410 });
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each(['missing', 'revoked', 'expired', 'deleted-trip'])(
    'rejects %s acceptance',
    async (state) => {
      const { service, invitation, manager } = fixture();
      manager.findOne
        .mockReset()
        .mockResolvedValueOnce(state === 'deleted-trip' ? null : trip)
        .mockResolvedValueOnce(
          state === 'missing'
            ? null
            : {
                ...invitation,
                ...(state === 'revoked' ? { revokedAt: new Date() } : {}),
                ...(state === 'expired' ? { expiresAt: new Date(0) } : {}),
              },
        );
      await expect(service.accept('user', token)).rejects.toMatchObject({ status: 404 });
      expect(manager.save).not.toHaveBeenCalled();
    },
  );
  it('rejects unknown tokens without opening a transaction', async () => {
    const { service, repo, source } = fixture();
    repo.findOne.mockResolvedValue(null);
    await expect(service.accept('user', token)).rejects.toMatchObject({ status: 404 });
    expect(source.transaction).not.toHaveBeenCalled();
  });
});
