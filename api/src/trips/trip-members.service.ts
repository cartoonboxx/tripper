import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { TripPaginationDto } from './dto/trip-pagination.dto.js';
import { tripAccess, idCursor, nextIdCursor } from './utils.js';

@Injectable()
export class TripMembersService {
  constructor(private readonly dataSource: DataSource) {}

  async list(userId: string, tripId: string, query: TripPaginationDto) {
    await tripAccess(this.dataSource.manager, userId, tripId);
    const scope = `members:${tripId}`;
    const cursor = idCursor(query.cursor, scope);
    const builder = this.dataSource
      .getRepository(TripMembersEntity)
      .createQueryBuilder('member')
      .innerJoinAndSelect('member.user', 'user')
      .where('member.tripId = :tripId', { tripId })
      .orderBy('member.userId', 'ASC');
    if (cursor) builder.andWhere('member.userId > :cursor', { cursor });
    const limit = query.limit ?? 50;
    const members = await builder.take(limit + 1).getMany();
    const page = members.slice(0, limit);
    return {
      data: page.map((member) => ({
        tripId,
        userId: member.userId,
        role: member.role,
        name: member.user.name,
        email: member.user.email,
        avatarColor: member.user.avatarColor,
      })),
      meta: {
        nextCursor: members.length > limit ? nextIdCursor(page.at(-1)!.userId, scope) : null,
      },
    };
  }

  async delete(userId: string, tripId: string, targetUserId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await tripAccess(manager, userId, tripId, true);
      const target = await manager.findOne(TripMembersEntity, {
        where: { tripId, userId: targetUserId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!target) throw new NotFoundException('Участник не найден');
      if (
        target.role === 'organizer' &&
        (await manager.count(TripMembersEntity, { where: { tripId, role: 'organizer' } })) <= 1
      ) {
        throw new ConflictException('Нельзя удалить последнего организатора');
      }
      await manager.delete(TripMembersEntity, { tripId, userId: targetUserId });
    });
  }
}
