import { beforeEach, describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Checklists from '@/pages/Checklists/ChecklistsPage.vue'
import Expenses from '@/pages/Expenses/ExpensesPage.vue'
import Places from '@/pages/Places/PlacesPage.vue'
import Settings from '@/pages/Settings/SettingsPage.vue'
import { useTravelStore } from '@/stores/travel'

beforeEach(() => setActivePinia(createPinia()))
const global = { mocks: { $route: { params: {} } }, stubs: { AppLink: true } }

describe('read-only pages', () => {
  it('connects checklist controls without changing data when switching lists', async () => {
    const wrapper = shallowMount(Checklists, { global })
    const before = JSON.stringify(useTravelStore().checklists)
    const lists = wrapper.vm.lists
    await wrapper.setData({ selected: lists[1]!.id })
    expect(wrapper.vm.active?.id).toBe(lists[1]!.id)
    expect(wrapper.vm.busy).toBe(false)
    for (const method of [
      'createChecklist',
      'renameChecklist',
      'removeChecklist',
      'attachChecklist',
      'addToTrip',
      'addItem',
      'editItem',
      'toggleItem',
      'removeItem',
      'saveOrder',
    ]) {
      expect(wrapper.vm).toHaveProperty(method)
    }
    expect(JSON.stringify(useTravelStore().checklists)).toBe(before)
  })
  it('preserves place filtering with API mutations', async () => {
    const wrapper = shallowMount(Places, { global })
    const store = useTravelStore()
    await wrapper.setData({ search: 'Любое место' })
    expect(wrapper.vm.places).toEqual([])
    expect(store.places).toEqual([])
    expect(wrapper.vm).toHaveProperty('save')
    expect(wrapper.vm).toHaveProperty('remove')
  })
  it('preserves expense filtering without local mutations', () => {
    const wrapper = shallowMount(Expenses, { global })
    expect(
      wrapper.vm.expenses.every((expense) => expense.tripId === wrapper.vm.expenseTripId),
    ).toBe(true)
    for (const method of ['save']) expect(wrapper.vm).not.toHaveProperty(method)
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
  })
  it('keeps unfinished settings controls disabled', () => {
    const wrapper = shallowMount(Settings, { global: { ...global, renderStubDefaultSlot: true } })
    expect(wrapper.vm.store.profile.name).toBe('')
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    for (const method of ['save', 'changePassword']) expect(wrapper.vm).not.toHaveProperty(method)
  })
})
