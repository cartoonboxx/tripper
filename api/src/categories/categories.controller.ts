import { SessionGuard } from '../sessions/session.guard.js';
import {
  Controller,
  UseGuards,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  Req,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { GetCategoriesQueryDto } from './dto/get-categories-query.dto.js';

@Controller('categories')
@UseGuards(SessionGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest, @Query() query: GetCategoriesQueryDto) {
    return this.categoriesService.findAll(req.user.id, query);
  }

  @Delete(':categoryId')
  @HttpCode(204)
  async remove(@Req() req: AuthenticatedRequest, @Param('categoryId', ParseUUIDPipe) id: string) {
    await this.categoriesService.remove(req.user.id, id);
  }
}
