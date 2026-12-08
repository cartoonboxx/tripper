import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersEntity } from './entities/users.entity.js';
import { InvitationsEntity } from './entities/invitation.entity.js';
import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

import { SessionsModule } from '../sessions/sessions.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([UsersEntity, InvitationsEntity]), SessionsModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
