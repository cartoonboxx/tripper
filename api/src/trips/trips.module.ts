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
import { SessionsModule } from '../sessions/sessions.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TripsEntity,
      TripMembersEntity,
      PlanEventsEntity,
      ExpensesEntity,
      DayCostEstimatesEntity,
      EventCostEstimatesEntity,
    ]),
    SessionsModule,
  ],
  controllers: [TripsController],
  providers: [TripsService],
})
export class TripsModule {}
