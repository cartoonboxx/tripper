import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionsEntity } from './entities/session.entity.js';
import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service.js';
import { SessionsController } from './sessions.controller.js';
import { CsrfService } from './csrf.service.js';
import { SessionGuard } from './session.guard.js';
import { CsrfGuard } from './scrf.guard.js';

@Module({
  imports: [TypeOrmModule.forFeature([SessionsEntity])],
  exports: [CsrfService, CsrfGuard, SessionGuard],
  controllers: [SessionsController],
  providers: [SessionsService, CsrfService, CsrfGuard, SessionGuard],
})
export class SessionsModule {}
