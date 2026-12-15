import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
  GoneException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';
import { InvitationsEntity } from '../users/entities/invitation.entity.js';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { CreateTripInvitationDto } from './dto/create-trip-invitation.dto.js';
import { tripAccess } from './utils.js';

@Injectable()
export class TripInvitationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  async create(userId: string, tripId: string, dto: CreateTripInvitationDto) {
    const expiresAt = new Date(dto.expiresAt);
    if (expiresAt.getTime() <= Date.now())
      throw new UnprocessableEntityException('Срок приглашения должен быть в будущем');
    const base =
      this.config.get<string>('APP_PUBLIC_URL') ??
      (this.config.get('NODE_ENV') === 'production' ? '' : 'http://localhost:5173');
    let url: URL;
    const token = randomBytes(32).toString('hex');
    try {
      url = new URL(`/join/${token}`, base);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    } catch {
      throw new ServiceUnavailableException('Настройте APP_PUBLIC_URL');
    }
    return this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const invitation = await manager.save(
        manager.create(InvitationsEntity, {
          tripId,
          createdById: userId,
          tokenHash: createHash('sha256').update(token).digest('hex'),
          expiresAt,
          maxUses: dto.maxUses,
          useCount: 0,
          revokedAt: null,
        }),
      );
      return {
        data: {
          id: invitation.id,
          tripId,
          createdById: userId,
          role: 'viewer',
          url: url.toString(),
          expiresAt: invitation.expiresAt,
          revokedAt: null,
          maxUses: invitation.maxUses,
          useCount: 0,
        },
      };
    });
  }

  async revoke(userId: string, tripId: string, invitationId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const invitation = await manager.findOne(InvitationsEntity, {
        where: { id: invitationId, tripId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invitation) throw new NotFoundException('Приглашение не найдено');
      if (!invitation.revokedAt)
        await manager.update(InvitationsEntity, invitation.id, { revokedAt: new Date() });
    });
  }

  async preview(token: string) {
    const invitation = await this.dataSource
      .getRepository(InvitationsEntity)
      .findOne({ where: { tokenHash: this.tokenHash(token) }, relations: { trip: true } });
    if (
      !invitation ||
      invitation.revokedAt ||
      invitation.expiresAt.getTime() <= Date.now() ||
      invitation.useCount >= invitation.maxUses
    ) {
      throw new NotFoundException('Приглашение недействительно');
    }
    const { name, country, startDate, endDate } = invitation.trip;
    return {
      data: {
        trip: { name, country, startDate, endDate },
        role: 'viewer',
        expiresAt: invitation.expiresAt,
      },
    };
  }

  async accept(userId: string, token: string) {
    const tokenHash = this.tokenHash(token);
    const reference = await this.dataSource
      .getRepository(InvitationsEntity)
      .findOne({ where: { tokenHash }, select: { tripId: true, id: true } });
    if (!reference) throw new NotFoundException('Приглашение недействительно');
    return this.dataSource.transaction(async (manager) => {
      // Same lock order as revocation and membership changes: trip, then invitation.
      const trip = await manager.findOne(TripsEntity, {
        where: { id: reference.tripId },
        lock: { mode: 'pessimistic_write' },
      });
      const invitation = await manager.findOne(InvitationsEntity, {
        where: { id: reference.id, tokenHash },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !trip ||
        !invitation ||
        invitation.revokedAt ||
        invitation.expiresAt.getTime() <= Date.now()
      ) {
        throw new NotFoundException('Приглашение недействительно');
      }
      let member = await manager.findOne(TripMembersEntity, { where: { tripId: trip.id, userId } });
      if (!member) {
        if (invitation.useCount >= invitation.maxUses)
          throw new GoneException('Лимит приглашения исчерпан');
        member = await manager.save(
          manager.create(TripMembersEntity, { tripId: trip.id, userId, role: 'viewer' }),
        );
        await manager.update(InvitationsEntity, invitation.id, {
          useCount: invitation.useCount + 1,
        });
      }
      return {
        data: {
          id: trip.id,
          createdById: trip.createdById,
          name: trip.name,
          country: trip.country,
          startDate: trip.startDate,
          endDate: trip.endDate,
          notes: trip.notes,
          photo: trip.photo,
          archived: trip.archived,
          role: member.role,
        },
      };
    });
  }

  private tokenHash(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException('Приглашение недействительно');
    return createHash('sha256').update(token).digest('hex');
  }
}
