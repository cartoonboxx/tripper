import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersEntity } from './entities/users.entity.js';
import { InvitationsEntity } from './entities/invitation.entity.js';
import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([UsersEntity, InvitationsEntity])],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
