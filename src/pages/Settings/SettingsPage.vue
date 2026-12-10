<template>
  <div :class="style.settingsPage">
    <SectionHeader
      header="Настройки"
      level="h1"
      paragraph="Немного о вас и о том, как вам удобнее планировать." />
    <Card :class="style.settingsCard">
      <div :class="style.settingsSectionTitle">
        <PhUser :size="19" />
        <h3>Личный профиль</h3>
      </div>
      <div :class="style.settingsAvatar">
        <Avatar
          :name="form.name || 'Профиль'"
          size="lg"
          color="#e9dfcf" />
        <div>
          <strong>{{ store.profile.name || 'Профиль' }}</strong>
          <p>Собиратель впечатлений</p>
        </div>
      </div>
      <form
        @submit.prevent
        :class="sharedStyle.formStack">
        <div :class="sharedStyle.formRow">
          <Input
            v-model="form.name"
            label="Ваше имя"
            required
            autocomplete="name" />
          <Input
            v-model="form.email"
            label="Электронная почта"
            type="email"
            autocomplete="email" />
        </div>
        <div :class="sharedStyle.formActions">
          <Button
            disabled
            type="submit">
            <PhCheck :size="16" />
            Сохранить изменения
          </Button>
        </div>
      </form>
    </Card>
    <Card :class="style.settingsCard">
      <SectionHeader
        header="Смена пароля"
        level="h2"
        paragraph="Пароль используется для входа на этом устройстве." />
      <form
        @submit.prevent
        :class="sharedStyle.formStack">
        <Input
          v-model="passwordForm.current"
          type="password"
          label="Текущий пароль"
          autocomplete="current-password"
          required
          :disabled="passwordSaving" />
        <div :class="sharedStyle.formRow">
          <Input
            v-model="passwordForm.next"
            type="password"
            label="Новый пароль"
            autocomplete="new-password"
            minlength="8"
            placeholder="Не менее 8 символов"
            required
            :disabled="passwordSaving" />
          <Input
            v-model="passwordForm.confirmation"
            type="password"
            label="Повторите новый пароль"
            autocomplete="new-password"
            minlength="8"
            required
            :disabled="passwordSaving" />
        </div>
        <p
          v-if="passwordError"
          :class="sharedStyle.errorText">
          {{ passwordError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            type="submit"
            disabled>
            Изменить пароль
          </Button>
        </div>
      </form>
    </Card>
    <SectionHeader
      header="Категории"
      level="h2"
      paragraph="Свои категории для расходов, мест и событий. Удаление категории не меняет сохранённые записи." />
    <section
      v-for="domain in categoryDomains"
      :key="domain.value">
      <Card :class="style.settingsCard">
        <SectionHeader
          :header="domain.label"
          level="h3" />
        <div :class="style.categories">
          <Badge
            v-for="category in defaultCategories[domain.value]"
            :key="category"
            variant="neutral">
            {{ category }}
          </Badge>
        </div>
        <ul
          v-if="customCategories(domain.value).length"
          :class="style.customCategories">
          <li
            v-for="category in customCategories(domain.value)"
            :key="category">
            <span>{{ category }}</span>
            <Button
              disabled
              variant="ghost"
              size="sm">
              <PhTrash :size="16" />
              Удалить
            </Button>
          </li>
        </ul>
        <form
          @submit.prevent
          :class="style.categoryForm">
          <Input
            v-model="categoryForms[domain.value].name"
            label="Новая категория"
            placeholder="Название категории"
            required
            @update:model-value="categoryForms[domain.value].error = ''" />
          <Button
            disabled
            type="submit">
            Добавить
          </Button>
          <p
            v-if="categoryForms[domain.value].error"
            :class="[style.categoryError, sharedStyle.errorText]">
            {{ categoryForms[domain.value].error }}
          </p>
        </form>
      </Card>
    </section>
    <Card :class="style.settingsCard">
      <div :class="style.settingsSectionTitle">
        <PhLockKey :size="19" />
        <h3>Управление аккаунтом</h3>
      </div>
      <p :class="sharedStyle.subtle">
        Это локальная версия Tripper. Изменения данных временно недоступны. Авторизация и
        синхронизация между устройствами требуют подключения сервера.
      </p>
      <div :class="style.settingsAccountRow">
        <div>
          <strong>Завершить сеанс</strong>
          <p>Завершение сеанса временно недоступно.</p>
        </div>
        <Button
          variant="secondary"
          @click="logout = true">
          <PhSignOut :size="16" />
          Выйти
        </Button>
      </div>
    </Card>
    <Modal
      :open="logout"
      title="Выйти из аккаунта?"
      @close="logout = false">
      <p :class="sharedStyle.subtle">Завершение сеанса временно недоступно.</p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          @click="logout = false">
          Остаться
        </Button>
        <Button @click="toLogout">Выйти</Button>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import sharedStyle from '@/styles/shared.module.scss'
import style from './SettingsPage.module.scss'
import { defineComponent } from 'vue'
import { categoryDomains, defaultCategories } from '@/data/categories.data'
import type { CategoryDomain } from '@/types/category.types'
import { PhCheck, PhLockKey, PhSignOut, PhUser, PhTrash } from '@phosphor-icons/vue'
import { useTravelStore } from '@/stores/travel'
import { Card, Input, Button, Avatar, Modal, Badge } from '@/components/ui'
import apiModule from '@/api/apiModule.ts'

export default defineComponent({
  name: 'SettingsPage',
  components: {
    SectionHeader,
    PhCheck,
    PhLockKey,
    PhSignOut,
    PhUser,
    PhTrash,
    Card,
    Input,
    Button,
    Avatar,
    Modal,
    Badge,
  },
  data() {
    return {
      sharedStyle,
      style,
      form: { ...useTravelStore().profile },
      logout: false,
      passwordForm: { current: '', next: '', confirmation: '' },
      passwordError: '',
      passwordSaving: false,
      categoryDomains,
      defaultCategories,
      categoryForms: {
        expenses: { name: '', error: '' },
        places: { name: '', error: '' },
      },
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    router() {
      return this.$router
    },
  },
  methods: {
    customCategories(domain: CategoryDomain) {
      return this.store.categories[domain].filter(
        (category) => !defaultCategories[domain].includes(category),
      )
    },
    async toLogout() {
      await apiModule.post('auth/logout')
      this.router.push('/')
    },
  },
})
</script>
