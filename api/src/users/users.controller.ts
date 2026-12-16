import type { Response } from 'express';
import { CsrfService } from '../sessions/csrf.service.js';
import { DeleteAccountDto } from './dto/delete-account.dto.js';
import { UpdatePasswordDto } from './dto/update-password.dto.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly csrfService: CsrfService,
  ) {}

  @Delete('me')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async removeMe(
    @Req() request: AuthenticatedRequest,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.usersService.removeMe(request.user.id, request.session, dto);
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

  @Patch('me/password')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async updatePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdatePasswordDto,
  ): Promise<void> {
    await this.usersService.updatePassword(request.user.id, request.session, dto);
  }

  @Patch('me')
  @UseGuards(CsrfGuard)
  async updateMe(@Req() request: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    const user = await this.usersService.updateMe(request.user.id, dto);
    return { data: user };
  }

  @Get('me')
  async me(@Req() request: AuthenticatedRequest) {
    const user = await this.usersService.getMe(request.user.id);

    return { data: user };
  }
}
