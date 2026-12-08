import { UpdatePasswordDto } from './dto/update-password.dto.js';
import { Body, Controller, Get, HttpCode, Patch, Req, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
