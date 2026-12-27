import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CategoriesEntity } from '../categories/entities/category.entity.js';
import { PlacesEntity } from './entities/place.entity.js';
import { CreatePlaceDto } from './dto/create-place.dto.js';
import { UpdatePlaceDto } from './dto/update-place.dto.js';

@Injectable()
export class PlacesService {
  constructor(private readonly dataSource: DataSource) {}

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

  async createPlace(userId: string, dto: CreatePlaceDto) {
    return this.dataSource.transaction(async (manager) => {
      const category = await manager.findOne(CategoriesEntity, {
        where: { id: dto.categoryId, domain: 'places', isActive: true },
        lock: { mode: 'pessimistic_read' },
      });

      if (!category || (category.ownerId !== null && category.ownerId !== userId)) {
        throw new NotFoundException('Категория не найдена');
      }

      const placeRepo = manager.getRepository(PlacesEntity);
      const newPlace = placeRepo.create({
        ownerId: userId,
        name: dto.name,
        categoryId: dto.categoryId,
        address: dto.address,
        latitude: dto.latitude,
        longitude: dto.longitude,
        description: dto.description,
        photo: dto.photo ?? '',
      });

      return placeRepo.save(newPlace);
    });
  }

  async getPlaceById(userId: string, id: string) {
    const place = await this.dataSource.getRepository(PlacesEntity).findOne({
      where: { id, ownerId: userId },
    });

    if (!place) {
      throw new NotFoundException('Место не найдено');
    }

    return place;
  }

  async updatePlace(userId: string, id: string, dto: UpdatePlaceDto) {
    return this.dataSource.transaction(async (manager) => {
      const placeRepo = manager.getRepository(PlacesEntity);
      const place = await placeRepo.findOne({
        where: { id, ownerId: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!place) throw new NotFoundException('Место не найдено');

      if (dto.categoryId !== undefined && dto.categoryId !== place.categoryId) {
        const category = await manager.findOne(CategoriesEntity, {
          where: { id: dto.categoryId, domain: 'places', isActive: true },
          lock: { mode: 'pessimistic_read' },
        });
        if (!category || (category.ownerId !== null && category.ownerId !== userId)) {
          throw new NotFoundException('Категория не найдена');
        }
        place.categoryId = dto.categoryId;
      }

      if (dto.photo !== undefined) place.photo = dto.photo;
      if (dto.name !== undefined) place.name = dto.name;
      if (dto.address !== undefined) place.address = dto.address;
      if (dto.latitude !== undefined) place.latitude = dto.latitude;
      if (dto.longitude !== undefined) place.longitude = dto.longitude;
      if (dto.description !== undefined) place.description = dto.description;

      if ((place.latitude === null) !== (place.longitude === null)) {
        throw new UnprocessableEntityException('Укажите широту и долготу');
      }

      return placeRepo.save(place);
    });
  }

  async deletePlace(userId: string, id: string): Promise<void> {
    const result = await this.dataSource
      .getRepository(PlacesEntity)
      .delete({ id, ownerId: userId });
    if (!result.affected) throw new NotFoundException('Место не найдено');
  }
}
