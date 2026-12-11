import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import SelectBase from '@/components/ui/Select/SelectBase.vue'
import { useTravelStore } from '@/stores/travel'
import apiModule from '@/api/apiModule'

const category = { id: 'food', name: 'Питание', domain: 'expenses' as const }
const popup = defineComponent({
  methods: { toggle() {} },
  template: '<div><slot name="trigger" :toggle="toggle" /><slot /></div>',
})
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('emits the category object from the native select and popup buttons', async () => {
  const wrapper = mount(SelectBase, {
    props: { modelValue: null, options: [{ label: category.name, value: category }] },
    global: { stubs: { FloatingPopup: popup } },
  })
  await wrapper.get('select').setValue('food')
  expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toEqual(category)
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('update:modelValue')?.[1]?.[0]).toEqual(category)
  await wrapper.setProps({ modelValue: { ...category } })
  expect(wrapper.get('select').element.value).toBe('food')
  wrapper.unmount()
})

it('keeps string values and rejects disabled options', async () => {
  const wrapper = mount(SelectBase, {
    props: {
      modelValue: 'all',
      options: [
        { label: 'Все', value: 'all' },
        { label: 'Нет', value: 'disabled', disabled: true },
      ],
    },
    global: { stubs: { FloatingPopup: popup } },
  })
  await wrapper.get('select').setValue('all')
  expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toBe('all')
  wrapper.vm.choose('disabled')
  expect(wrapper.emitted('update:modelValue')).toHaveLength(1)
  wrapper.unmount()
})

it('sends the selected category ID to the expense API', async () => {
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({
    data: { id: 'expense', tripId: 'trip', title: 'Обед', amount: '100.00', categoryId: 'food' },
  })
  await useTravelStore().addExpense(
    { title: 'Обед', amount: '100', category, tripId: 'trip' },
    'trip',
  )
  expect(post).toHaveBeenCalledWith(
    'trips/trip/expenses',
    {
      title: 'Обед',
      amount: '100',
      categoryId: 'food',
    },
    { notify: false },
  )
  expect(useTravelStore().expenses[0]).toMatchObject({
    title: 'Обед',
    amount: 100,
    category: 'Питание',
  })
})

it('supports explicitly choosing no category', async () => {
  const wrapper = mount(SelectBase, {
    props: {
      modelValue: category,
      options: [
        { label: 'Без категории', value: null },
        { label: category.name, value: category },
      ],
    },
    global: { stubs: { FloatingPopup: popup } },
  })
  await wrapper.get('select').setValue('')
  expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toBeNull()
  wrapper.unmount()
})
