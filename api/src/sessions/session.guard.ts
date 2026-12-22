import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { SessionsEntity } from './entities/session.entity.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.tripper_session;
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      throw this.unauthorized();
    }

    const session = await this.dataSource.getRepository(SessionsEntity).findOne({
      where: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      select: { id: true, userId: true, tokenHash: true },
    });
    if (!session) throw this.unauthorized();
    const expectedUser = request.headers?.['x-tripper-user'];
    if (expectedUser && expectedUser !== session.userId) throw this.unauthorized();

    request.user = { id: session.userId };
    request.session = { id: session.id, tokenHash: session.tokenHash };
    return true;
  }

  private unauthorized() {
    return new UnauthorizedException({
      error: { code: 'UNAUTHORIZED', message: 'Требуется вход', requestId: randomUUID() },
    });
  }
}
