import type { DataSource, EntityManager } from 'typeorm';
import { CategoriesEntity } from '../categories/entities/category.entity.js';
import { PlacesEntity } from './entities/place.entity.js';
import { PlacesService } from './places.service.js';

const dto = {
  name: 'Museum',
  categoryId: '550e8400-e29b-41d4-a716-446655440000',
  address: 'Main Street',
  latitude: '55.75',
  longitude: '37.61',
  description: '',
  photo: '/photos/museum.png',
};

function fixture(category: { ownerId: string | null } | null) {
  const saved = { id: 'place-id', ownerId: 'user-id', ...dto };
  const repo = {
    create: vi.fn().mockReturnValue(saved),
    save: vi.fn().mockResolvedValue(saved),
  };
  const manager = {
    findOne: vi.fn().mockResolvedValue(category),
    getRepository: vi.fn().mockReturnValue(repo),
  };
  const dataSource = {
    transaction: vi.fn((work: (manager: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
    ),
  };
  const service = new PlacesService(dataSource as unknown as DataSource);
  return { service, manager, repo, saved };
}

describe('PlacesService.createPlace', () => {
  it.each([null, 'user-id'])(
    'creates a place for an accessible category owned by %s',
    async (ownerId) => {
      const { service, manager, repo, saved } = fixture({ ownerId });
      await expect(service.createPlace('user-id', dto)).resolves.toEqual(saved);
      expect(manager.findOne).toHaveBeenCalledWith(CategoriesEntity, {
        where: { id: dto.categoryId, domain: 'places', isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      expect(manager.getRepository).toHaveBeenCalledWith(PlacesEntity);
      expect(repo.create).toHaveBeenCalledWith({ ownerId: 'user-id', ...dto });
      expect(repo.save).toHaveBeenCalledWith(saved);
    },
  );

  it.each([null, { ownerId: 'another-user' }])(
    'rejects an unavailable category: %j',
    async (category) => {
      const { service, repo } = fixture(category);
      await expect(service.createPlace('user-id', dto)).rejects.toMatchObject({ status: 404 });
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it('propagates save failures', async () => {
    const { service, repo } = fixture({ ownerId: null });
    const error = new Error('Database error');
    repo.save.mockRejectedValue(error);
    await expect(service.createPlace('user-id', dto)).rejects.toBe(error);
  });
});

describe('PlacesService.getPlaceById', () => {
  function lookup(place: object | null) {
    const repo = { findOne: vi.fn().mockResolvedValue(place) };
    const dataSource = { getRepository: vi.fn().mockReturnValue(repo) };
    return { service: new PlacesService(dataSource as unknown as DataSource), repo, dataSource };
  }

  it('returns the requested place scoped to its owner', async () => {
    const place = { id: 'place-id', ownerId: 'user-id', ...dto };
    const { service, repo, dataSource } = lookup(place);
    await expect(service.getPlaceById('user-id', 'place-id')).resolves.toEqual(place);
    expect(dataSource.getRepository).toHaveBeenCalledWith(PlacesEntity);
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'place-id', ownerId: 'user-id' },
    });
  });

  it('returns 404 when no place matches the ID and owner', async () => {
    const { service } = lookup(null);
    await expect(service.getPlaceById('user-id', 'place-id')).rejects.toMatchObject({
      status: 404,
      message: 'Место не найдено',
    });
  });
});

describe('Place mutations', () => {
  function mutation(place: object | null = { id: 'place-id', ownerId: 'user-id', ...dto }) {
    const repo = {
      findOne: vi.fn().mockResolvedValue(place),
      save: vi.fn(async (value: unknown) => value),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };
    const manager = {
      getRepository: vi.fn().mockReturnValue(repo),
      findOne: vi.fn().mockResolvedValue({ ownerId: null }),
    };
    const source = {
      getRepository: manager.getRepository,
      transaction: vi.fn((work: (manager: EntityManager) => Promise<unknown>) =>
        work(manager as unknown as EntityManager),
      ),
    };
    return { service: new PlacesService(source as unknown as DataSource), repo, manager };
  }

  it('updates supplied fields and preserves other fields', async () => {
    const { service, repo, manager } = mutation();
    await expect(
      service.updatePlace('user-id', 'place-id', { name: 'Updated' }),
    ).resolves.toMatchObject({
      ...dto,
      name: 'Updated',
      ownerId: 'user-id',
    });
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'place-id', ownerId: 'user-id' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.findOne).not.toHaveBeenCalled();
  });

  it('keeps an unchanged category when it is no longer available for selection', async () => {
    const { service, manager } = mutation();
    manager.findOne.mockResolvedValue(null);
    const place = await service.updatePlace('user-id', 'place-id', {
      name: 'Updated',
      categoryId: dto.categoryId,
    });
    expect(place).toMatchObject({ name: 'Updated', categoryId: dto.categoryId });
    expect(manager.findOne).not.toHaveBeenCalled();
  });

  it.each([null, 'user-id'])('accepts an accessible category owned by %s', async (ownerId) => {
    const { service, manager } = mutation({
      id: 'place-id',
      ownerId: 'user-id',
      ...dto,
      categoryId: null,
    });
    manager.findOne.mockResolvedValue({ ownerId });
    await service.updatePlace('user-id', 'place-id', { categoryId: dto.categoryId });
    expect(manager.findOne).toHaveBeenCalledWith(CategoriesEntity, {
      where: { id: dto.categoryId, domain: 'places', isActive: true },
      lock: { mode: 'pessimistic_read' },
    });
  });

  it.each([null, { ownerId: 'other-user' }])(
    'rejects inaccessible category %j',
    async (category) => {
      const { service, manager, repo } = mutation({
        id: 'place-id',
        ownerId: 'user-id',
        ...dto,
        categoryId: null,
      });
      manager.findOne.mockResolvedValue(category);
      await expect(
        service.updatePlace('user-id', 'place-id', { categoryId: dto.categoryId }),
      ).rejects.toMatchObject({ status: 404 });
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it('rejects an update of a missing or foreign place', async () => {
    const { service, repo } = mutation(null);
    await expect(
      service.updatePlace('user-id', 'place-id', { name: 'Updated' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('rejects incomplete coordinates for a place without coordinates', async () => {
    const { service, repo } = mutation({ ...dto, latitude: null, longitude: null });
    await expect(
      service.updatePlace('user-id', 'place-id', { latitude: '55' }),
    ).rejects.toMatchObject({ status: 422 });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('deletes only a place belonging to the current user', async () => {
    const { service, repo } = mutation();
    await expect(service.deletePlace('user-id', 'place-id')).resolves.toBeUndefined();
    expect(repo.delete).toHaveBeenCalledWith({ id: 'place-id', ownerId: 'user-id' });
  });

  it('returns 404 if deletion matches no place', async () => {
    const { service, repo } = mutation();
    repo.delete.mockResolvedValue({ affected: 0 });
    await expect(service.deletePlace('user-id', 'place-id')).rejects.toMatchObject({ status: 404 });
  });
});
