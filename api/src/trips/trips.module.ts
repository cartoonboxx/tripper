import { TransferController } from './transfer.controller.js';
import { TransferService } from './transfer.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripsEntity } from './entities/trips.entity.js';
import { TripMembersEntity } from './entities/trip-member.entity.js';
import { PlanEventsEntity } from './entities/plan-event.entity.js';
import { ExpensesEntity } from './entities/expense.entity.js';
import { DayCostEstimatesEntity } from './entities/day-cost-estimate.entity.js';
import { EventCostEstimatesEntity } from './entities/event-cost-estimate.entity.js';
import { Module } from '@nestjs/common';
import { TripsService } from './trips.service.js';
import { TripsController } from './trips.controller.js';
import { TripExtrasController, InvitationsController } from './trip-extras.controller.js';
import { TripExpensesService } from './trip-expenses.service.js';
import { TripMembersService } from './trip-members.service.js';
import { TripInvitationsService } from './trip-invitations.service.js';
import { TripCostService } from './trip-cost.service.js';
import { TripCostProvider } from './trip-cost.provider.js';
import { InvitationsEntity } from '../users/entities/invitation.entity.js';
import { SessionsModule } from '../sessions/sessions.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TripsEntity,
      TripMembersEntity,
      PlanEventsEntity,
      ExpensesEntity,
      InvitationsEntity,
      DayCostEstimatesEntity,
      EventCostEstimatesEntity,
    ]),
    SessionsModule,
  ],
  controllers: [TransferController, TripsController, TripExtrasController, InvitationsController],
  providers: [
    TransferService,
    TripsService,
    TripExpensesService,
    TripMembersService,
    TripInvitationsService,
    TripCostService,
    TripCostProvider,
  ],
})
export class TripsModule {}
