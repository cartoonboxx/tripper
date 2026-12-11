import { SessionsModule } from '../sessions/sessions.module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesEntity } from './entities/category.entity.js';
import { Module } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';
import { CategoriesController } from './categories.controller.js';

@Module({
  imports: [SessionsModule, TypeOrmModule.forFeature([CategoriesEntity])],
  controllers: [CategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
