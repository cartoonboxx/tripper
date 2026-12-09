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
  it('keeps checklist controls while disabling writes', async () => {
    const wrapper = shallowMount(Checklists, { global })
    const before = JSON.stringify(useTravelStore().checklists)
    const lists = wrapper.vm.lists
    await wrapper.setData({ selected: lists[1]!.id })
    expect(wrapper.vm.active?.id).toBe(lists[1]!.id)
    expect(
      wrapper
        .findAll('checkbox-stub')
        .every((checkbox) => checkbox.attributes('disabled') !== undefined),
    ).toBe(true)
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    expect(JSON.stringify(useTravelStore().checklists)).toBe(before)
  })
  it('preserves place filtering without creation and deletion', async () => {
    const wrapper = shallowMount(Places, { global })
    const store = useTravelStore()
    await wrapper.setData({ search: store.places[0]!.name })
    expect(wrapper.vm.places.map((place) => place.id)).toContain(store.places[0]!.id)
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    for (const method of ['save', 'remove', 'uploadPhoto'])
      expect(wrapper.vm).not.toHaveProperty(method)
  })
  it('preserves expense filtering without local mutations', () => {
    const wrapper = shallowMount(Expenses, { global })
    expect(
      wrapper.vm.expenses.every((expense) => expense.tripId === wrapper.vm.expenseTripId),
    ).toBe(true)
    for (const method of ['save', 'removeExpense']) expect(wrapper.vm).not.toHaveProperty(method)
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
  })
  it('keeps settings forms without save handlers', () => {
    const wrapper = shallowMount(Settings, { global: { ...global, renderStubDefaultSlot: true } })
    expect(wrapper.vm.store.profile.name).toBe('Александр')
    expect(
      wrapper
        .findAll('button-stub[type=submit]')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    for (const method of ['save', 'changePassword', 'addCategory', 'removeCategory'])
      expect(wrapper.vm).not.toHaveProperty(method)
  })
})
