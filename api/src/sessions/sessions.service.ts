import { hashPassword, verifyPassword } from '../users/password.js';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, IsNull, MoreThan, QueryFailedError } from 'typeorm';
import { LoginDto } from './dto/login.dto.js';
import { UsersEntity } from '../users/entities/users.entity.js';
import { RegistrationDto } from './dto/create-session.dto.js';
import { SessionsEntity } from './entities/session.entity.js';
import { ChecklistsService } from '../checklists/checklists.service.js';

@Injectable()
export class SessionsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly checklistsService: ChecklistsService,
  ) {}

  async logout(sessionId: string): Promise<void> {
    const now = new Date();
    const result = await this.dataSource.getRepository(SessionsEntity).update(
      {
        id: sessionId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(now),
      },
      { revokedAt: now, pushSubscription: null },
    );

    if (result.affected !== 1) throw this.sessionRequired();
  }

  private sessionRequired(): UnauthorizedException {
    return new UnauthorizedException({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Требуется вход',
        requestId: randomUUID(),
      },
    });
  }

  async login(dto: LoginDto, previousSessionToken?: string) {
    const user = await this.dataSource.getRepository(UsersEntity).findOne({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, name: true, email: true, avatarColor: true, passwordHash: true },
    });
    // Unknown accounts still perform scrypt to avoid a fast account-existence check.
    const fallbackHash = `scrypt$131072$8$1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    const passwordMatches = await verifyPassword(dto.password, user?.passwordHash ?? fallbackHash);
    if (!user || !passwordMatches) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Неверный email или пароль',
          requestId: randomUUID(),
        },
      });
    }

    const sessionToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.dataSource.transaction(async (manager) => {
      if (previousSessionToken) {
        await manager.update(
          SessionsEntity,
          {
            userId: user.id,
            tokenHash: createHash('sha256').update(previousSessionToken).digest('hex'),
            revokedAt: IsNull(),
          },
          { revokedAt: new Date() },
        );
      }
      await manager.save(
        manager.create(SessionsEntity, { userId: user.id, tokenHash, expiresAt, revokedAt: null }),
      );
    });

    return {
      user: { id: user.id, name: user.name, email: user.email, avatarColor: user.avatarColor },
      sessionToken,
      expiresAt,
    };
  }

  async register(dto: RegistrationDto) {
    const passwordHash = await hashPassword(dto.password);
    const sessionToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    try {
      const user = await this.dataSource.transaction(async (manager) => {
        const entity = manager.create(UsersEntity, {
          name: dto.name.trim(),
          email: dto.email.trim().toLowerCase(),
          passwordHash,
          avatarColor: '#376B59',
        });
        const savedUser = await manager.save(entity);

        await this.checklistsService.createDefaults(manager, savedUser.id);

        await manager.save(
          manager.create(SessionsEntity, {
            userId: savedUser.id,
            tokenHash,
            expiresAt,
            revokedAt: null,
          }),
        );

        return {
          id: savedUser.id,
          name: savedUser.name,
          email: savedUser.email,
          avatarColor: savedUser.avatarColor,
        };
      });

      return { user, sessionToken, expiresAt };
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driverError = error.driverError as { code?: string; constraint?: string };
        if (driverError.code === '23505' && driverError.constraint === 'users_email_unique') {
          throw new ConflictException('Пользователь с таким email уже существует');
        }
      }
      throw error;
    }
  }
}
