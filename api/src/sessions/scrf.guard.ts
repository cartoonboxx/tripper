import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { CsrfService } from './csrf.service.js';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly csrfService: CsrfService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    const cookieValue: unknown = request.cookies?.tripper_csrf;
    const token = request.get('X-CSRF-Token');

    if (!this.csrfService.verify(cookieValue, token)) {
      throw new ForbiddenException('CSRF-токен отсутствует или недействителен');
    }

    return true;
  }
}
