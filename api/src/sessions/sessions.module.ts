import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionsEntity } from './entities/session.entity.js';
import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service.js';
import { SessionsController } from './sessions.controller.js';
import { CsrfService } from './csrf.service.js';
import { CsrfGuard } from './scrf.guard.js';

@Module({
  imports: [TypeOrmModule.forFeature([SessionsEntity])],
  controllers: [SessionsController],
  providers: [SessionsService, CsrfService, CsrfGuard],
})
export class SessionsModule {}
