<template>
  <AuthLayout>
    <template v-if="generatedPassword">
      <SectionHeader
        header="Аккаунт создан"
        paragraph="Сохраните пароль: он понадобится для входа по имени пользователя. Мы показываем его только сейчас."
        level="h1"
        :class="style.authHeading" />
      <div :class="sharedStyle.formStack">
        <Input
          :model-value="store.profile.name"
          label="Имя пользователя"
          readonly
          autocomplete="off" />
        <Input
          :model-value="generatedPassword"
          label="Сгенерированный пароль"
          readonly
          autocomplete="off" />
        <Button
          disabled
          variant="secondary">
          <PhCopy :size="17" />
          {{ passwordCopied ? 'Пароль скопирован' : 'Скопировать пароль' }}
        </Button>
        <p
          v-if="error"
          :class="sharedStyle.errorText">
          {{ error }}
        </p>
        <Button
          to="/"
          size="lg">
          Продолжить
          <PhArrowRight :size="17" />
        </Button>
      </div>
    </template>
    <template v-else>
      <SectionHeader
        header="Ваши планы. Ваши открытия."
        paragraph="Соберите все идеи в одном месте — и отправляйтесь навстречу новому."
        level="h1"
        :class="style.authHeading" />
      <form
        @submit.prevent="authUser()"
        :class="sharedStyle.formStack">
        <Input
          v-model="name"
          label="Ваше имя"
          placeholder="Как к вам обращаться?"
          :required="!isNameOnly"
          :disabled="isNameOnly"
          autocomplete="name" />
        <Input
          v-model="email"
          label="Электронная почта"
          type="email"
          placeholder="you@example.com"
          :required="!isNameOnly"
          :disabled="isNameOnly"
          autocomplete="email" />
        <Input
          v-model="password"
          label="Пароль"
          type="password"
          placeholder="Не менее 8 символов"
          minlength="8"
          :required="!isNameOnly"
          :disabled="isNameOnly"
          autocomplete="new-password" />

        <span :class="sharedStyle.labelMiddle">или введите только имя</span>

        <Input
          v-model="onlyName"
          label="Введите только имя"
          placeholder="Как к вам обращаться?"
          autocomplete="name" />
        <p :class="sharedStyle.subtle">
          Почта не нужна. Пароль создадим автоматически и покажем после регистрации.
        </p>

        <Checkbox
          v-model="accepted"
          label="Согласен с условиями использования" />
        <p
          v-if="error"
          :class="sharedStyle.errorText">
          {{ error }}
        </p>
        <Button
          type="submit"
          :disabled="submitting || !isFilled"
          size="lg">
          Создать аккаунт
          <PhArrowRight :size="17" />
        </Button>
      </form>
      <p :class="style.authSwitch">
        Уже с нами?
        <AppLink :to="{ path: '/login', query: { redirect: $route.query.redirect } }">
          Войти
        </AppLink>
      </p>
    </template>
  </AuthLayout>
</template>
<script lang="ts">
import { authRedirect } from '@/router/authRedirect'
import { defineComponent } from 'vue'
import { PhArrowRight, PhCopy } from '@phosphor-icons/vue'
import AuthLayout from '@/components/auth/AuthLayout/AuthLayout.vue'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { Input, Button, Checkbox } from '@/components/ui'
import { useTravelStore } from '@/stores/travel'
import sharedStyle from '@/styles/shared.module.scss'
import style from '@/components/auth/AuthLayout/AuthLayout.module.scss'
import { useUtilsStore } from '@/stores/utils'
import apiModule, { ApiError } from '@/api/apiModule'

export default defineComponent({
  name: 'RegistrationPage',
  components: { AuthLayout, SectionHeader, Input, Button, Checkbox, PhArrowRight, PhCopy },
  data() {
    return {
      style,
      sharedStyle,
      name: '',
      onlyName: '',
      email: '',
      password: '',
      accepted: false,
      error: '',
      submitting: false,
      generatedPassword: '',
      passwordCopied: false,
    }
  },
  computed: {
    isNameOnly(): boolean {
      return Boolean(this.onlyName.trim())
    },
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    isFilled() {
      return this.accepted && this.name && this.email && this.password
    },
  },
  methods: {
    async authUser() {
      if (this.submitting || !this.isFilled) return
      this.error = ''
      this.submitting = true
      try {
        await apiModule.post('/auth/registration', {
          name: this.name,
          email: this.email,
          password: this.password,
          accepted: this.accepted,
        })
        await this.$router.replace(authRedirect(this.$route.query.redirect))
      } catch (error) {
        if (!(error instanceof ApiError))
          useUtilsStore().notify('Не удалось создать аккаунт.', 'error')
      } finally {
        this.submitting = false
      }
    },
  },
})
</script>
