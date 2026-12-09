import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import Login from '@/pages/Auth/Login/LoginPage.vue'
import Registration from '@/pages/Auth/Registration/RegistrationPage.vue'

describe('authentication without local account emulation', () => {
  for (const component of [Login, Registration]) {
    it(`${component.name} keeps its form without local account handlers`, () => {
      const wrapper = shallowMount(component, {
        global: { stubs: { AuthLayout: { template: '<div><slot /></div>' } } },
      })
      expect(wrapper.find('form').exists()).toBe(true)
      expect(wrapper.get('button-stub[type=submit]').attributes('disabled')).toBeDefined()
      expect(wrapper.vm).not.toHaveProperty('submit')
    })
  }
})
