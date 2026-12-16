import { SessionsModule } from '../sessions/sessions.module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChecklistEntity } from './entities/checklist.entity.js';
import { ChecklistItemsEntity } from './entities/checklist-item.entity.js';
import { forwardRef, Module } from '@nestjs/common';
import { ChecklistsService } from './checklists.service.js';
import { ChecklistsController } from './checklists.controller.js';

@Module({
  imports: [
    forwardRef(() => SessionsModule),
    TypeOrmModule.forFeature([ChecklistEntity, ChecklistItemsEntity]),
  ],
  controllers: [ChecklistsController],
  providers: [ChecklistsService],
  exports: [ChecklistsService],
})
export class ChecklistsModule {}
