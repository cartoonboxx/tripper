import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { CategoriesEntity, type CategoryDomain } from './entities/category.entity.js';

export async function requireActiveCategory(
  manager: EntityManager,
  userId: string,
  id: string,
  domain: CategoryDomain,
) {
  const category = await manager.findOne(CategoriesEntity, {
    where: { id, domain, isActive: true },
    lock: { mode: 'pessimistic_read' },
  });
  if (!category || (category.ownerId !== null && category.ownerId !== userId))
    throw new NotFoundException('Категория не найдена');
}
