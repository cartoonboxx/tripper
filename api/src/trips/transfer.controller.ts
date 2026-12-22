import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';
import { TransferService } from './transfer.service.js';
import { TransferDto } from './dto/transfer.dto.js';

@Controller('transfer')
@UseGuards(SessionGuard)
export class TransferController {
  constructor(private readonly service: TransferService) {}
  @Get()
  exportData(@Req() request: AuthenticatedRequest) {
    return this.service.exportData(request.user.id);
  }
  @Post()
  @UseGuards(CsrfGuard)
  importData(@Req() request: AuthenticatedRequest, @Body() dto: TransferDto) {
    return this.service.importData(request.user.id, dto);
  }
}
