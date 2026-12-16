import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { authRedirect } from '@/router/authRedirect'
import { Button } from '@/components/ui'
import Login from '@/pages/Auth/Login/LoginPage.vue'
import Registration from '@/pages/Auth/Registration/RegistrationPage.vue'

describe('authentication without local account emulation', () => {
  for (const component of [Login, Registration]) {
    it(`${component.name} keeps its form without local account handlers`, () => {
      const wrapper = shallowMount(component, {
        global: {
          mocks: { $route: { query: { redirect: '/join/' + 'a'.repeat(64) } } },
          stubs: {
            AppLink: { props: ['to'], template: '<a :href="to.query.redirect"><slot /></a>' },
            AuthLayout: { template: '<div><slot /></div>' },
          },
        },
      })
      expect(wrapper.find('form').exists()).toBe(true)
      expect(wrapper.getComponent(Button).props('disabled')).toBe(true)
      expect(wrapper.get('a').attributes('href')).toBe('/join/' + 'a'.repeat(64))
      expect(wrapper.vm).not.toHaveProperty('submit')
    })
  }
})

describe('redirect after authentication', () => {
  it('keeps invitations and protected dashboard links', () => {
    const path = '/join/' + 'a'.repeat(64)
    expect(authRedirect(path)).toBe(path)
    expect(authRedirect('/dashboard/trips?filter=all')).toBe('/dashboard/trips?filter=all')
  })
  it('ignores external URLs and invalid destinations', () => {
    for (const destination of [
      '//example.com',
      'https://example.com',
      '/login',
      '/join/invalid',
      null,
    ]) {
      expect(authRedirect(destination)).toBe('/dashboard')
    }
  })
})
