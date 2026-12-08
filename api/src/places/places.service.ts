import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UsersService } from '../users/users.service.js';
import { PlacesEntity } from './entities/place.entity.js';

@Injectable()
export class PlacesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

  async getPlaces(
    userId: string,
    search: string,
    categoryId: string,
    limit: number,
    cursor: string,
  ) {
    const query = this.dataSource
      .getRepository(PlacesEntity)
      .createQueryBuilder('place')
      .where('place.ownerId = :userId', { userId });

    if (search?.trim()) {
      query.andWhere('place.name ILIKE :search', {
        search: `%${search.trim()}%`,
      });
    }

    if (categoryId) {
      query.andWhere('place.categoryId = :categoryId', { categoryId });
    }

    if (cursor) {
      query.andWhere('place.id > :cursor', { cursor });
    }

    const places = await query
      .orderBy('place.id', 'ASC')
      .take(limit + 1)
      .getMany();

    const hasMore = places.length > limit;

    const items = places.slice(0, limit);

    return {
      data: items,
      meta: {
        nextCursor: hasMore ? items[items.length - 1].id : null,
      },
    };
  }
}
