import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { Button } from '@/components/ui'
import Login from '@/pages/Auth/Login/LoginPage.vue'
import Registration from '@/pages/Auth/Registration/RegistrationPage.vue'

describe('authentication without local account emulation', () => {
  for (const component of [Login, Registration]) {
    it(`${component.name} keeps its form without local account handlers`, () => {
      const wrapper = shallowMount(component, {
        global: { stubs: { AppLink: true, AuthLayout: { template: '<div><slot /></div>' } } },
      })
      expect(wrapper.find('form').exists()).toBe(true)
      expect(wrapper.getComponent(Button).props('disabled')).toBe(component === Login)
      expect(wrapper.vm).not.toHaveProperty('submit')
    })
  }
})
