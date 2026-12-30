import type { DataSource, EntityManager } from 'typeorm';
import { ChecklistEntity } from './entities/checklist.entity.js';
import { ChecklistItemsEntity } from './entities/checklist-item.entity.js';
import { ChecklistsService } from './checklists.service.js';

function fixture() {
  const checklist = { id: 'list', ownerId: 'owner', tripId: null, title: 'Packing' };
  const items = [
    { id: 'a', checklistId: 'list', title: 'Passport', checked: true, position: 0 },
    { id: 'b', checklistId: 'list', title: 'Tickets', checked: false, position: 1 },
  ];
  const manager = {
    findOne: vi.fn().mockResolvedValue(checklist),
    find: vi.fn().mockResolvedValue(items),
    create: vi.fn((_entity: unknown, data: object) => data),
    save: vi.fn(async (_entity: unknown, data: unknown) => data),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const source = {
    manager,
    transaction: vi.fn((work: (manager: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
    ),
  };
  return {
    service: new ChecklistsService(source as unknown as DataSource),
    manager,
    checklist,
    items,
  };
}

describe('ChecklistsService', () => {
  it('creates a personal library list with no initial items', async () => {
    const { service, manager } = fixture();
    await expect(service.create('owner', { title: 'Packing' })).resolves.toEqual({
      data: { ownerId: 'owner', title: 'Packing', tripId: null, items: [] },
    });
    expect(manager.findOne).not.toHaveBeenCalled();
  });

  it('requires membership to create a trip list', async () => {
    const { service, manager } = fixture();
    manager.findOne.mockResolvedValue(null);
    await expect(
      service.create('owner', { title: 'Packing', tripId: 'trip' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('scopes detail lookup to the owner', async () => {
    const { service, manager, checklist, items } = fixture();
    await expect(service.findOne('owner', 'list')).resolves.toEqual({
      data: { ...checklist, items },
    });
    expect(manager.findOne).toHaveBeenCalledWith(ChecklistEntity, {
      where: { id: 'list', ownerId: 'owner' },
    });
  });

  it.each([
    'findOne',
    'update',
    'createItem',
    'updateItem',
    'removeItem',
    'reorderItems',
    'copy',
  ] as const)('rejects inaccessible lists for %s', async (method) => {
    const { service, manager } = fixture();
    manager.findOne.mockResolvedValue(null);
    const calls = {
      findOne: () => service.findOne('owner', 'list'),
      update: () => service.update('owner', 'list', { title: 'New' }),
      createItem: () => service.createItem('owner', 'list', { title: 'New' }),
      updateItem: () => service.updateItem('owner', 'list', 'a', { checked: true }),
      removeItem: () => service.removeItem('owner', 'list', 'a'),
      reorderItems: () => service.reorderItems('owner', 'list', { itemIds: [] }),
      copy: () => service.copy('owner', 'list', { tripId: 'trip' }),
    };
    await expect(calls[method]()).rejects.toMatchObject({ status: 404 });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('renames without changing ownership or trip', async () => {
    const { service } = fixture();
    await expect(service.update('owner', 'list', { title: 'Documents' })).resolves.toMatchObject({
      data: { title: 'Documents', ownerId: 'owner', tripId: null },
    });
  });

  it('appends an unchecked item', async () => {
    const { service } = fixture();
    await expect(service.createItem('owner', 'list', { title: 'Bag' })).resolves.toEqual({
      data: { checklistId: 'list', title: 'Bag', checked: false, position: 2 },
    });
  });

  it('scopes item updates to their checklist and preserves false', async () => {
    const { service, manager, checklist, items } = fixture();
    manager.findOne.mockResolvedValueOnce(checklist).mockResolvedValueOnce(items[0]);
    await expect(
      service.updateItem('owner', 'list', 'a', { checked: false }),
    ).resolves.toMatchObject({ data: { checked: false, title: 'Passport' } });
    expect(manager.findOne).toHaveBeenLastCalledWith(ChecklistItemsEntity, {
      where: { id: 'a', checklistId: 'list' },
    });
  });

  it('rejects an item from another list', async () => {
    const { service, manager, checklist } = fixture();
    manager.findOne.mockResolvedValueOnce(checklist).mockResolvedValueOnce(null);
    await expect(service.updateItem('owner', 'list', 'foreign', {})).rejects.toMatchObject({
      status: 404,
    });
  });

  it.each([[], ['a'], ['a', 'a'], ['a', 'foreign']])(
    'rejects incomplete or invalid orders %j',
    async (...args) => {
      const { service, manager } = fixture();
      await expect(
        service.reorderItems('owner', 'list', { itemIds: args as string[] }),
      ).rejects.toMatchObject({ status: 422 });
      expect(manager.update).not.toHaveBeenCalled();
    },
  );

  it('reorders all items', async () => {
    const { service, manager } = fixture();
    const result = await service.reorderItems('owner', 'list', { itemIds: ['b', 'a'] });
    expect(result.data.items.map((item) => [item.id, item.position])).toEqual([
      ['b', 0],
      ['a', 1],
    ]);
    expect(manager.update).toHaveBeenCalledTimes(2);
  });

  it('normalizes positions after deletion', async () => {
    const { service, manager, items } = fixture();
    manager.find.mockResolvedValue([items[1]]);
    await service.removeItem('owner', 'list', 'a');
    expect(manager.delete).toHaveBeenCalledWith(ChecklistItemsEntity, {
      id: 'a',
      checklistId: 'list',
    });
    expect(manager.update).toHaveBeenCalledWith(
      ChecklistItemsEntity,
      { id: 'b', checklistId: 'list' },
      { position: 0 },
    );
  });

  it('deletes only an owned list', async () => {
    const { service, manager } = fixture();
    await service.remove('owner', 'list');
    expect(manager.delete).toHaveBeenCalledWith(ChecklistEntity, { id: 'list', ownerId: 'owner' });
    manager.delete.mockResolvedValue({ affected: 0 });
    await expect(service.remove('owner', 'list')).rejects.toMatchObject({ status: 404 });
  });

  it('requires organizer role for copies', async () => {
    const { service, manager, checklist } = fixture();
    manager.findOne.mockResolvedValueOnce(checklist).mockResolvedValueOnce({ role: 'viewer' });
    await expect(service.copy('owner', 'list', { tripId: 'trip' })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('copies items without IDs and resets checked', async () => {
    const { service, manager, checklist } = fixture();
    manager.findOne.mockResolvedValueOnce(checklist).mockResolvedValueOnce({ role: 'organizer' });
    manager.save.mockResolvedValueOnce({ ...checklist, id: 'copy', tripId: 'trip' });
    const result = await service.copy('owner', 'list', { tripId: 'trip' });
    expect(result.data.items).toEqual([
      { checklistId: 'copy', title: 'Passport', checked: false, position: 0 },
      { checklistId: 'copy', title: 'Tickets', checked: false, position: 1 },
    ]);
  });

  it('rejects malformed cursors', async () => {
    const { service } = fixture();
    await expect(service.findAll('owner', { limit: 50, cursor: 'bad' })).rejects.toMatchObject({
      status: 422,
    });
  });

  it('keeps interleaved items in order and includes empty lists', async () => {
    const { service, manager, checklist, items } = fixture();
    const other = { ...items[0], id: 'c', checklistId: 'other' };
    manager.find
      .mockResolvedValueOnce([
        checklist,
        { ...checklist, id: 'other' },
        { ...checklist, id: 'empty' },
      ])
      .mockResolvedValueOnce([items[0], other, items[1]]);
    const result = await service.findAll('owner', { limit: 3 });
    expect(result.data.map((list) => list.items)).toEqual([items, [other], []]);
  });

  it('filters the library and returns a next cursor', async () => {
    const { service, manager, checklist } = fixture();
    manager.find
      .mockResolvedValueOnce([checklist, { ...checklist, id: 'next' }])
      .mockResolvedValueOnce([]);
    const result = await service.findAll('owner', { limit: 1 });
    expect(result.data).toHaveLength(1);
    expect(result.meta.nextCursor).toBeTypeOf('string');
    expect(manager.find.mock.calls[0][1]).toMatchObject({ where: { ownerId: 'owner' }, take: 2 });
  });
});
