import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent } from 'vue'
import { installStores } from '@/plugins/stores'
import { stores } from '@/stores'

const Consumer = defineComponent({
  computed: {
    toast() {
      return this.$utilsStore.toast
    },
  },
  methods: {
    clear() {
      this.$utilsStore.clearNotification()
    },
  },
  template: '<button @click="clear">{{ toast }}</button>',
})

function mountConsumer() {
  const pinia = createPinia()
  return {
    pinia,
    wrapper: mount(Consumer, { global: { plugins: [pinia, [installStores, pinia]] } }),
  }
}

describe('global stores', () => {
  it('exposes every registered store from the application Pinia', () => {
    const { pinia, wrapper } = mountConsumer()
    setActivePinia(createPinia())
    for (const name of Object.keys(stores) as (keyof typeof stores)[]) {
      expect(wrapper.vm[name]).toBe(stores[name](pinia))
    }
    wrapper.unmount()
  })

  it('keeps state reactive and isolated between applications', async () => {
    const first = mountConsumer()
    const second = mountConsumer()
    first.wrapper.vm.$utilsStore.toast = 'Сообщение'
    await first.wrapper.vm.$nextTick()
    expect(first.wrapper.text()).toBe('Сообщение')
    expect(second.wrapper.text()).toBe('')
    await first.wrapper.trigger('click')
    expect(first.wrapper.text()).toBe('')
    first.wrapper.unmount()
    second.wrapper.unmount()
  })
})
