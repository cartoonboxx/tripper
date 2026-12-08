import { UpdatePasswordDto } from './dto/update-password.dto.js';
import { hashPassword, verifyPassword } from './password.js';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource, IsNull, MoreThan, Not, QueryFailedError } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { SessionsEntity } from '../sessions/entities/session.entity.js';

import { UsersEntity } from './entities/users.entity.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { AuthenticatedSession } from '../types/authenticated-request.js';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  async updatePassword(
    userId: string,
    authenticatedSession: AuthenticatedSession,
    dto: UpdatePasswordDto,
  ): Promise<void> {
    const { tokenHash } = authenticatedSession;

    await this.dataSource.transaction(async (manager) => {
      // Serialize password changes so concurrent requests cannot reuse the old password.
      const user = await manager.findOne(UsersEntity, {
        where: { id: userId },
        select: { id: true, passwordHash: true },
        lock: { mode: 'pessimistic_write' },
      });
      const session = await manager.findOne(SessionsEntity, {
        where: {
          userId,
          id: authenticatedSession.id,
          tokenHash,
          revokedAt: IsNull(),
          expiresAt: MoreThan(new Date()),
        },
      });
      if (!user || !session) {
        throw new UnauthorizedException({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Требуется вход',
            requestId: randomUUID(),
          },
        });
      }
      if (!(await verifyPassword(dto.currentPassword, user.passwordHash))) {
        throw new UnauthorizedException({
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Неверный текущий пароль',
            requestId: randomUUID(),
          },
        });
      }

      const passwordHash = await hashPassword(dto.newPassword);
      await manager.update(UsersEntity, user.id, { passwordHash });
      await manager.update(
        SessionsEntity,
        {
          userId: user.id,
          tokenHash: Not(tokenHash),
          revokedAt: IsNull(),
        },
        { revokedAt: new Date() },
      );
    });
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const user = await this.getMe(userId);
    const patch: UpdateProfileDto = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.email !== undefined) patch.email = dto.email;
    if (dto.avatarColor !== undefined) patch.avatarColor = dto.avatarColor;

    try {
      if (Object.keys(patch).length > 0) {
        await this.dataSource.getRepository(UsersEntity).update(user.id, patch);
      }
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driverError = error.driverError as { code?: string; constraint?: string };
        if (driverError.code === '23505' && driverError.constraint === 'users_email_unique') {
          throw new ConflictException({
            error: {
              code: 'CONFLICT',
              message: 'Пользователь с таким email уже существует',
              requestId: randomUUID(),
            },
          });
        }
      }
      throw error;
    }

    return {
      id: user.id,
      name: patch.name ?? user.name,
      email: patch.email ?? user.email,
      avatarColor: patch.avatarColor ?? user.avatarColor,
    };
  }

  async getMe(userId: string) {
    const user = await this.dataSource.getRepository(UsersEntity).findOne({
      where: { id: userId },
      select: { id: true, name: true, email: true, avatarColor: true },
    });
    if (!user) {
      throw new UnauthorizedException({
        error: { code: 'UNAUTHORIZED', message: 'Требуется вход', requestId: randomUUID() },
      });
    }
    const { id, name, email, avatarColor } = user;
    return { id, name, email, avatarColor };
  }
}
