import { DataSource, QueryFailedError } from 'typeorm';
import { GetCategoriesQueryDto } from './dto/get-categories-query.dto.js';
import { CategoriesService } from './categories.service.js';
import { CategoriesEntity } from './entities/category.entity.js';

const category = {
  id: '60000000-0000-4000-8000-000000000001',
  ownerId: 'owner',
  domain: 'places',
  name: 'Парк',
  isActive: true,
};
function fixture() {
  const insert = {
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    orIgnore: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({}),
  };
  const repo = {
    createQueryBuilder: vi.fn().mockReturnValue(insert),
    create: vi.fn((value: object) => value),
    save: vi.fn().mockResolvedValue(category),
    findOneOrFail: vi.fn().mockResolvedValue({ hiddenCategoryIds: [] }),
    existsBy: vi.fn().mockResolvedValue(false),
    find: vi.fn().mockResolvedValue([category]),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const source = { getRepository: vi.fn().mockReturnValue(repo) };
  return { service: new CategoriesService(source as unknown as DataSource), repo, source, insert };
}

describe('CategoriesService', () => {
  it('ensures system defaults exist before listing and ignores existing rows', async () => {
    const { service, repo, insert } = fixture();
    await service.findAll('owner', new GetCategoriesQueryDto());
    expect(insert.values).toHaveBeenCalledWith(
      expect.arrayContaining([
        { ownerId: null, domain: 'expenses', name: 'Проживание', isActive: true },
        { ownerId: null, domain: 'expenses', name: 'Транспорт', isActive: true },
        { ownerId: null, domain: 'expenses', name: 'Питание', isActive: true },
        { ownerId: null, domain: 'places', name: 'Музей', isActive: true },
      ]),
    );
    expect(insert.orIgnore).toHaveBeenCalled();
    expect(insert.execute.mock.invocationCallOrder[0]).toBeLessThan(
      repo.find.mock.invocationCallOrder[0],
    );
    await service.findAll('owner', new GetCategoriesQueryDto());
    expect(insert.orIgnore).toHaveBeenCalledTimes(2);
  });
  it('creates an active category owned by the session user', async () => {
    const { service, repo } = fixture();
    await expect(service.create('owner', { domain: 'places', name: 'Парк' })).resolves.toEqual({
      data: category,
    });
    expect(repo.create).toHaveBeenCalledWith({
      ownerId: 'owner',
      domain: 'places',
      name: 'Парк',
      isActive: true,
    });
  });
  it('returns 409 for a duplicate owner category', async () => {
    const { service, repo } = fixture();
    repo.save.mockRejectedValue(
      new QueryFailedError(
        'insert',
        [],
        Object.assign(new Error(), { code: '23505', constraint: 'categories_owner_unique' }),
      ),
    );
    await expect(service.create('owner', { domain: 'places', name: 'Парк' })).rejects.toMatchObject(
      { status: 409 },
    );
  });
  it('propagates unrelated database errors', async () => {
    const { service, repo } = fixture();
    const error = new Error('Unavailable');
    repo.save.mockRejectedValue(error);
    await expect(service.create('owner', { domain: 'places', name: 'Парк' })).rejects.toBe(error);
  });
  it('lists only active system and own categories with a domain filter', async () => {
    const { service, repo, source } = fixture();
    await expect(service.findAll('owner', { domain: 'places', limit: 50 })).resolves.toEqual({
      data: [category],
      meta: { nextCursor: null },
    });
    expect(source.getRepository).toHaveBeenCalledWith(CategoriesEntity);
    const query = repo.find.mock.calls[0][0];
    expect(query).toMatchObject({ order: { id: 'ASC' }, take: 51 });
    expect(query.where[0]).toMatchObject({ isActive: true, domain: 'places' });
    expect(query.where[0].ownerId.type).toBe('isNull');
    expect(query.where[1]).toEqual({ isActive: true, domain: 'places', ownerId: 'owner' });
  });
  it('includes inactive personal labels only for the current owner when requested', async () => {
    const { service, repo } = fixture();
    repo.find.mockResolvedValueOnce([{ ...category, isActive: false }]);
    const result = await service.findAll('owner', { limit: 50, includeHidden: 'true' });
    expect(repo.find.mock.calls[0][0].where[1]).toEqual({ ownerId: 'owner' });
    expect(result.data[0]).toMatchObject({ name: category.name, isActive: false });
  });
  it('paginates with a cursor bound to the domain', async () => {
    const { service, repo } = fixture();
    repo.find.mockResolvedValueOnce([category, { ...category, id: 'next' }]);
    const result = await service.findAll('owner', { domain: 'places', limit: 1 });
    expect(result.data).toHaveLength(1);
    const cursor = result.meta.nextCursor!;
    await service.findAll('owner', { domain: 'places', limit: 1, cursor });
    expect(repo.find.mock.calls[1][0].where[1].id.value).toBe(category.id);
    await expect(
      service.findAll('owner', { domain: 'expenses', limit: 1, cursor }),
    ).rejects.toMatchObject({ status: 422 });
  });
  it.each([
    '',
    'bad',
    Buffer.from('null').toString('base64url'),
    Buffer.from('{"id":"invalid","domain":null}').toString('base64url'),
  ])('rejects invalid cursor %s', async (cursor) => {
    const { service, repo } = fixture();
    await expect(service.findAll('owner', { limit: 50, cursor })).rejects.toMatchObject({
      status: 422,
    });
    expect(repo.find).not.toHaveBeenCalled();
  });
  it('soft deletes only the current user category', async () => {
    const { service, repo } = fixture();
    await expect(service.remove('owner', category.id)).resolves.toBeUndefined();
    expect(repo.update).toHaveBeenCalledWith(
      { id: category.id, ownerId: 'owner' },
      { isActive: false },
    );
  });
  it('returns 404 for a foreign or missing category', async () => {
    const { service, repo } = fixture();
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(service.remove('owner', category.id)).rejects.toMatchObject({ status: 404 });
  });
});
