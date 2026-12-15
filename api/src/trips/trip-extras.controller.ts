import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';
import { TripExpensesService } from './trip-expenses.service.js';
import { TripMembersService } from './trip-members.service.js';
import { TripInvitationsService } from './trip-invitations.service.js';
import { TripCostService } from './trip-cost.service.js';
import {
  CreateTripExpenseDto,
  UpdateTripExpenseDto,
  TripExpensesQueryDto,
  ExpenseCategoryQueryDto,
} from './dto/trip-expense.dto.js';
import { TripPaginationDto } from './dto/trip-pagination.dto.js';
import { CreateTripInvitationDto } from './dto/create-trip-invitation.dto.js';

@Controller('trips')
@UseGuards(SessionGuard)
export class TripExtrasController {
  constructor(
    private readonly expenses: TripExpensesService,
    private readonly members: TripMembersService,
    private readonly invitations: TripInvitationsService,
    private readonly costs: TripCostService,
  ) {}

  @Get(':tripId/expenses')
  listExpenses(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Query() query: TripExpensesQueryDto,
  ) {
    return this.expenses.list(request.user.id, tripId, query);
  }
  @Get(':tripId/expenses/summary')
  expenseSummary(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Query() query: ExpenseCategoryQueryDto,
  ) {
    return this.expenses.summary(request.user.id, tripId, query);
  }
  @Post(':tripId/expenses')
  @UseGuards(CsrfGuard)
  createExpense(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Body() dto: CreateTripExpenseDto,
  ) {
    return this.expenses.create(request.user.id, tripId, dto);
  }
  @Post(':tripId/expenses/from-analysis')
  @HttpCode(200)
  @UseGuards(CsrfGuard)
  saveAnalysisExpenses(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
  ) {
    return this.costs.saveExpenses(request.user.id, tripId);
  }
  @Patch(':tripId/expenses/:expenseId')
  @UseGuards(CsrfGuard)
  updateExpense(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('expenseId', new ParseUUIDPipe()) expenseId: string,
    @Body() dto: UpdateTripExpenseDto,
  ) {
    return this.expenses.update(request.user.id, tripId, expenseId, dto);
  }
  @Delete(':tripId/expenses/:expenseId')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async deleteExpense(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('expenseId', new ParseUUIDPipe()) expenseId: string,
  ) {
    await this.expenses.delete(request.user.id, tripId, expenseId);
  }
  @Get(':tripId/members')
  listMembers(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Query() query: TripPaginationDto,
  ) {
    return this.members.list(request.user.id, tripId, query);
  }
  @Delete(':tripId/members/:userId')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async deleteMember(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    await this.members.delete(request.user.id, tripId, userId);
  }
  @Post(':tripId/invitations')
  @UseGuards(CsrfGuard)
  createInvitation(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Body() dto: CreateTripInvitationDto,
  ) {
    return this.invitations.create(request.user.id, tripId, dto);
  }
  @Delete(':tripId/invitations/:invitationId')
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  async revokeInvitation(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
  ) {
    await this.invitations.revoke(request.user.id, tripId, invitationId);
  }
  @Get(':tripId/days/:day/cost-estimate')
  dayCost(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('day') day: string,
  ) {
    return this.costs.get(request.user.id, tripId, day);
  }
  @Post(':tripId/days/:day/cost-estimate')
  @HttpCode(200)
  @UseGuards(CsrfGuard)
  calculateDayCost(
    @Req() request: AuthenticatedRequest,
    @Param('tripId', new ParseUUIDPipe()) tripId: string,
    @Param('day') day: string,
  ) {
    return this.costs.calculate(request.user.id, tripId, day);
  }
}

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: TripInvitationsService) {}
  @Get(':token')
  preview(@Param('token') token: string) {
    return this.invitations.preview(token);
  }

  @Post(':token/accept')
  @HttpCode(200)
  @UseGuards(SessionGuard, CsrfGuard)
  accept(@Req() request: AuthenticatedRequest, @Param('token') token: string) {
    return this.invitations.accept(request.user.id, token);
  }
}
