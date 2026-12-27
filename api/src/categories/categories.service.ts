import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { And, DataSource, In, IsNull, MoreThan, Not, QueryFailedError } from 'typeorm';
import { isUUID } from 'class-validator';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { GetCategoriesQueryDto } from './dto/get-categories-query.dto.js';
import { UsersEntity } from '../users/entities/users.entity.js';
import { defaultCategories } from './default-categories.data.js';
import type { CategoryDomain } from './entities/category.entity.js';
import { CategoriesEntity } from './entities/category.entity.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly dataSource: DataSource) {}

  private async ensureDefaultCategories() {
    const categories = (Object.keys(defaultCategories) as CategoryDomain[]).flatMap((domain) =>
      defaultCategories[domain].map((name) => ({
        ownerId: null,
        domain,
        name,
        isActive: true,
      })),
    );

    await this.dataSource
      .getRepository(CategoriesEntity)
      .createQueryBuilder()
      .insert()
      .values(categories)
      .orIgnore()
      .execute();
  }

  private categoryData(category: CategoriesEntity) {
    return {
      id: category.id,
      ownerId: category.ownerId,
      domain: category.domain,
      name: category.name,
      isActive: category.isActive,
    };
  }

  async create(userId: string, dto: CreateCategoryDto) {
    const repo = this.dataSource.getRepository(CategoriesEntity);
    try {
      const category = await repo.save(
        repo.create({ ownerId: userId, domain: dto.domain, name: dto.name, isActive: true }),
      );
      return { data: this.categoryData(category) };
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driverError = error.driverError as { code?: string; constraint?: string };
        if (driverError.code === '23505' && driverError.constraint === 'categories_owner_unique') {
          throw new ConflictException('Категория с таким названием уже существует');
        }
      }
      throw error;
    }
  }

  async findAll(userId: string, query: GetCategoriesQueryDto) {
    let cursor: string | undefined;
    if (query.cursor !== undefined) {
      try {
        if (!/^[A-Za-z0-9_-]+$/.test(query.cursor)) throw new Error();
        const parsed: unknown = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed !== 'object') throw new Error();
        const value = parsed as Record<string, unknown>;
        if (
          typeof value.id !== 'string' ||
          !isUUID(value.id) ||
          value.domain !== (query.domain ?? null)
        )
          throw new Error();
        cursor = value.id;
      } catch {
        throw new UnprocessableEntityException('Некорректный курсор');
      }
    }
    if (!query.cursor) await this.ensureDefaultCategories();

    const user = await this.dataSource.getRepository(UsersEntity).findOneOrFail({
      where: { id: userId },
      select: { hiddenCategoryIds: true },
    });
    const hidden = user.hiddenCategoryIds;
    const limit = query.limit ?? 50;
    const includeHidden = query.includeHidden === 'true';
    const filters = {
      ...(query.domain ? { domain: query.domain } : {}),
      ...(cursor ? { id: MoreThan(cursor) } : {}),
    };
    if (hidden.length && !includeHidden) {
      const visible = Not(In(hidden));
      filters.id = cursor ? And(MoreThan(cursor), visible) : visible;
    }
    const rows = await this.dataSource.getRepository(CategoriesEntity).find({
      where: [
        { ...filters, ownerId: IsNull(), isActive: true },
        { ...filters, ownerId: userId, ...(!includeHidden && { isActive: true }) },
      ],
      order: { id: 'ASC' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((category) => ({
        ...this.categoryData(category),
        isActive: category.isActive && !hidden.includes(category.id),
      })),
      meta: {
        nextCursor:
          rows.length > limit
            ? Buffer.from(
                JSON.stringify({ id: page[page.length - 1].id, domain: query.domain ?? null }),
              ).toString('base64url')
            : null,
      },
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.dataSource
      .getRepository(CategoriesEntity)
      .update({ id, ownerId: userId }, { isActive: false });
    if (result.affected) return;

    const system = await this.dataSource.getRepository(CategoriesEntity).existsBy({
      id,
      ownerId: IsNull(),
      isActive: true,
    });
    if (!system) throw new NotFoundException('Категория не найдена');

    await this.dataSource
      .createQueryBuilder()
      .update(UsersEntity)
      .set({ hiddenCategoryIds: () => 'array_append(hidden_category_ids, :categoryId)' })
      .where('id = :userId AND NOT (:categoryId = ANY(hidden_category_ids))', {
        userId,
        categoryId: id,
      })
      .execute();
  }
}
