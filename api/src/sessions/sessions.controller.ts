import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { LoginDto } from './dto/login.dto.js';
import { CsrfService } from './csrf.service.js';
import { SessionGuard } from './session.guard.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { CsrfGuard } from './scrf.guard.js';
import { RegistrationDto } from './dto/create-session.dto.js';
import { SessionsService } from './sessions.service.js';

@Controller('auth')
export class SessionsController {
  constructor(
    private readonly csrfService: CsrfService,
    private readonly sessionsService: SessionsService,
  ) {}

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard, CsrfGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessionsService.logout(request.session.id);
    this.csrfService.revoke(request.cookies?.tripper_csrf);

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };
    response.clearCookie('tripper_session', cookieOptions);
    response.clearCookie('tripper_csrf', cookieOptions);
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(CsrfGuard)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const previousSession: unknown = request.cookies?.tripper_session;
    const { user, sessionToken, expiresAt } = await this.sessionsService.login(
      dto,
      typeof previousSession === 'string' ? previousSession : undefined,
    );
    response.cookie('tripper_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    });
    this.csrfService.revoke(request.cookies?.tripper_csrf);
    const csrf = this.csrfService.issue();
    response.cookie('tripper_csrf', csrf.cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: this.csrfService.ttl,
    });
    return { data: user };
  }

  @Get('csrf')
  getCsrf(@Res({ passthrough: true }) response: Response) {
    const { token, cookieValue } = this.csrfService.issue();

    response.cookie('tripper_csrf', cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: this.csrfService.ttl,
    });

    return {
      data: {
        token,
      },
    };
  }

  @Post('registration')
  @UseGuards(CsrfGuard)
  async registration(@Body() dto: RegistrationDto, @Res({ passthrough: true }) response: Response) {
    const { user, sessionToken, expiresAt } = await this.sessionsService.register(dto);

    response.cookie('tripper_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    });

    response.setHeader('Cache-Control', 'no-store');

    return {
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
      },
    };
  }
}
