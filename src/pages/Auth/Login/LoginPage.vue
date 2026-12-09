<template>
  <AuthLayout>
    <SectionHeader
      header="Рады видеть вас снова"
      paragraph="Ваши маршруты, любимые места и будущие впечатления уже ждут."
      level="h1"
      :class="style.authHeading" />
    <form
      @submit.prevent
      :class="sharedStyle.formStack">
      <Input
        v-model="email"
        :label="usesUsername ? 'Имя пользователя' : 'Электронная почта'"
        :type="usesUsername ? 'text' : 'email'"
        :placeholder="usesUsername ? 'Ваше имя пользователя' : 'you@example.com'"
        required
        :autocomplete="usesUsername ? 'username' : 'email'" />
      <Input
        v-model="password"
        label="Пароль"
        type="password"
        placeholder="Не менее 8 символов"
        minlength="8"
        required
        autocomplete="current-password" />
      <p
        v-if="error"
        :class="sharedStyle.errorText">
        {{ error }}
      </p>
      <Button
        type="submit"
        size="lg"
        disabled>
        Войти
        <PhArrowRight :size="17" />
      </Button>
    </form>
    <p :class="style.authSwitch">
      Ещё нет аккаунта?
      <AppLink to="/registration">Зарегистрироваться</AppLink>
    </p>
  </AuthLayout>
</template>
<script lang="ts">
import { defineComponent } from 'vue'
import { PhArrowRight } from '@phosphor-icons/vue'
import AuthLayout from '@/components/auth/AuthLayout/AuthLayout.vue'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { Input, Button } from '@/components/ui'
import { useTravelStore } from '@/stores/travel'
import sharedStyle from '@/styles/shared.module.scss'
import style from '@/components/auth/AuthLayout/AuthLayout.module.scss'

export default defineComponent({
  name: 'LoginPage',
  components: { AuthLayout, SectionHeader, Input, Button, PhArrowRight },
  data() {
    return {
      style,
      sharedStyle,
      email: '',
      password: '',
      error: '',
      submitting: false,
    }
  },
  computed: {
    usesUsername(): boolean {
      return false
    },
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
  },
  methods: {},
})
</script>
