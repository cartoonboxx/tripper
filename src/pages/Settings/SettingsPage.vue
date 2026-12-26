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
          :color="form.avatarColor" />
        <div>
          <strong>{{ store.profile.name || 'Профиль' }}</strong>
          <button
            type="button"
            :class="style.avatarColorControl"
            :disabled="profileSaving"
            @click="openPalette">
            <span :style="{ backgroundColor: form.avatarColor }" />
            Цвет аватара
            <PhCaretDown :size="14" />
          </button>
        </div>
      </div>
      <form
        @submit.prevent="toSaveProfile"
        :class="sharedStyle.formStack">
        <div :class="sharedStyle.formRow">
          <Input
            v-model="form.name"
            label="Ваше имя"
            maxlength="160"
            :disabled="profileSaving"
            required
            autocomplete="name" />
          <Input
            v-model="form.email"
            label="Электронная почта"
            type="email"
            required
            maxlength="254"
            :disabled="profileSaving"
            autocomplete="email" />
        </div>
        <p
          v-if="profileError"
          :class="sharedStyle.errorText">
          {{ profileError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            :disabled="profileSaving || !isProfileChanged"
            type="submit">
            <PhCheck :size="16" />
            Сохранить изменения
          </Button>
        </div>
      </form>
    </Card>
    <AppSettings />
    <Card :class="style.settingsCard">
      <SectionHeader
        header="Смена пароля"
        level="h2"
        paragraph="Пароль используется для входа на этом устройстве." />
      <form
        @submit.prevent="toChangePassword"
        :class="sharedStyle.formStack">
        <Input
          v-model="passwordForm.current"
          type="password"
          label="Текущий пароль"
          autocomplete="current-password"
          minlength="8"
          maxlength="128"
          required
          :disabled="passwordSaving" />
        <div :class="sharedStyle.formRow">
          <Input
            v-model="passwordForm.next"
            type="password"
            label="Новый пароль"
            autocomplete="new-password"
            minlength="8"
            maxlength="128"
            placeholder="Не менее 8 символов"
            required
            :disabled="passwordSaving" />
          <Input
            v-model="passwordForm.confirmation"
            type="password"
            label="Повторите новый пароль"
            autocomplete="new-password"
            minlength="8"
            maxlength="128"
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
            :disabled="passwordSaving || !isPasswordFormFilled">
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
            :key="category.id">
            <span>{{ category.name }}</span>
            <Tooltip text="Удалить">
              <Button
                :disabled="categoryForms[domain.value].saving || !!deletingCategory"
                @click="removeCategory(category)"
                variant="ghost"
                iconOnly
                size="sm">
                <PhTrash :size="16" />
              </Button>
            </Tooltip>
          </li>
        </ul>
        <form
          @submit.prevent="addCategory(domain.value)"
          :class="style.categoryForm">
          <Input
            v-model="categoryForms[domain.value].name"
            label="Новая категория"
            placeholder="Название категории"
            maxlength="80"
            :disabled="categoryForms[domain.value].saving"
            required
            @update:model-value="categoryForms[domain.value].error = ''" />
          <Button
            :disabled="
              categoryForms[domain.value].saving || !categoryForms[domain.value].name.trim()
            "
            type="submit">
            {{ categoryForms[domain.value].saving ? 'Добавляем…' : 'Добавить' }}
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
      <SectionHeader
        header="Перенос данных"
        level="h2"
        paragraph="В JSON попадут созданные вами поездки с событиями и расходами, личные места, категории и чек-листы. Фотографии сохраняются как ссылки. Профиль и участники не переносятся." />
      <div :class="sharedStyle.formStack">
        <div>
          <Button
            variant="secondary"
            :disabled="transferBusy"
            @click="exportData">
            Скачать JSON
          </Button>
        </div>
        <p :class="sharedStyle.subtle">
          Выберите файл Tripper до 10 МБ. Импорт добавит копии в текущий аккаунт. Повторный импорт
          создаст дубликаты. Категории с одинаковым названием объединятся.
        </p>
        <label :class="style.transferFile">
          Файл JSON
          <input
            ref="transferInput"
            type="file"
            accept=".json,application/json"
            :disabled="transferBusy"
            @change="selectFile" />
        </label>
        <p
          v-if="transferError"
          :class="sharedStyle.errorText">
          {{ transferError }}
        </p>
        <p v-if="transferMessage">{{ transferMessage }}</p>
        <div>
          <Button
            :disabled="transferBusy || !transferFile"
            @click="importData">
            Импортировать JSON
          </Button>
        </div>
      </div>
    </Card>
    <Card :class="style.settingsCard">
      <div :class="style.settingsSectionTitle">
        <PhLockKey :size="19" />
        <h3>Управление аккаунтом</h3>
      </div>
      <p :class="sharedStyle.subtle">Управляйте сеансом и удалением своих данных.</p>
      <div :class="style.settingsAccountRow">
        <div>
          <strong>Завершить сеанс</strong>
          <p>Выйти из аккаунта на этом устройстве.</p>
        </div>
        <Button
          variant="secondary"
          @click="logout = true">
          <PhSignOut :size="16" />
          Выйти
        </Button>
      </div>
    </Card>
    <Card :class="style.settingsCard">
      <SectionHeader
        header="Удаление аккаунта"
        level="h2"
        paragraph="Аккаунт, личные места, чек-листы, категории и созданные вами поездки будут удалены без возможности восстановления. Участники потеряют доступ к этим поездкам." />
      <Button
        variant="danger"
        @click="openAccountDeletion">
        Удалить аккаунт
      </Button>
    </Card>
    <Modal
      :open="paletteOpen"
      title="Цвет аватара"
      @close="paletteOpen = false">
      <div :class="style.palette">
        <label
          v-for="color in avatarColors"
          :key="color.value">
          <input
            type="radio"
            name="avatar-color"
            v-model="draftColor"
            :value="color.value" />
          <span :style="{ backgroundColor: color.value }">{{ color.name }}</span>
        </label>
      </div>
      <label :class="style.customColor">
        <input
          type="color"
          v-model="draftColor" />
        <span :style="{ backgroundColor: draftColor }" />
        Свой цвет
        <strong>{{ draftColor.toUpperCase() }}</strong>
      </label>
      <div :class="style.paletteActions">
        <Button
          variant="secondary"
          @click="paletteOpen = false">
          Отмена
        </Button>
        <Button @click="applyColor">Применить</Button>
      </div>
    </Modal>
    <Modal
      :open="accountDeletionOpen"
      title="Удалить аккаунт?"
      @close="closeAccountDeletion">
      <form
        :class="sharedStyle.formStack"
        @submit.prevent="deleteAccount">
        <p :class="sharedStyle.subtle">
          Все ваши сеансы будут завершены. Созданные вами поездки будут удалены для всех участников.
          Восстановить данные будет невозможно.
        </p>
        <Input
          v-model="deletionPassword"
          type="password"
          label="Пароль для подтверждения"
          autocomplete="current-password"
          minlength="8"
          maxlength="128"
          required
          :disabled="accountDeleting" />
        <p
          v-if="deletionError"
          :class="sharedStyle.errorText">
          {{ deletionError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="accountDeleting"
            @click="closeAccountDeletion">
            Отмена
          </Button>
          <Button
            variant="danger"
            type="submit"
            :disabled="accountDeleting || !deletionPassword">
            {{ accountDeleting ? 'Удаляем…' : 'Удалить навсегда' }}
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="logout"
      title="Выйти из аккаунта?"
      @close="logout = false">
      <p :class="sharedStyle.subtle">Для продолжения работы потребуется снова войти.</p>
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
import { deleteChanges } from '@/stores/offline'
import AppSettings from './AppSettings.vue'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import sharedStyle from '@/styles/shared.module.scss'
import style from './SettingsPage.module.scss'
import { defineComponent } from 'vue'
import { categoryDomains, defaultCategories } from '@/data/categories.data'
import type { Category, CategoryDomain } from '@/types/category.types'
import { PhCaretDown, PhCheck, PhLockKey, PhSignOut, PhUser, PhTrash } from '@phosphor-icons/vue'
import { useTravelStore } from '@/stores/travel'
import { Card, Input, Button, Avatar, Modal, Badge } from '@/components/ui'
import apiModule, { type ApiResponse } from '@/api/apiModule.ts'
import Tooltip from '@/components/ui/Tooltip/TooltipStyle.vue'

export default defineComponent({
  name: 'SettingsPage',
  components: {
    AppSettings,
    Tooltip,
    SectionHeader,
    PhCaretDown,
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
      transferBusy: false,
      transferFile: null as File | null,
      transferError: '',
      transferMessage: '',
      profileError: '',
      profileSaving: false,
      paletteOpen: false,
      draftColor: '',
      avatarColors: [
        { name: 'Сиреневый', value: '#c19bea' },
        { name: 'Лавандовый', value: '#a29af5' },
        { name: 'Голубой', value: '#87bef5' },
        { name: 'Бирюзовый', value: '#70d7de' },
        { name: 'Зелёный', value: '#8cd3a2' },
        { name: 'Жёлтый', value: '#f9e679' },
        { name: 'Оранжевый', value: '#ffb766' },
        { name: 'Розовый', value: '#f58fb8' },
        { name: 'Коралловый', value: '#ff9589' },
        { name: 'Песочный', value: '#e9dfcf' },
      ],
      logout: false,
      accountDeletionOpen: false,
      accountDeleting: false,
      deletionPassword: '',
      deletionError: '',
      passwordForm: { current: '', next: '', confirmation: '' },
      passwordError: '',
      passwordSaving: false,
      deletingCategory: '',
      categoryDomains,
      defaultCategories,
      categoryForms: {
        expenses: { name: '', error: '', saving: false },
        places: { name: '', error: '', saving: false },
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
    isPasswordFormFilled() {
      return Boolean(
        this.passwordForm.next && this.passwordForm.current && this.passwordForm.confirmation,
      )
    },
    isProfileChanged() {
      return (
        this.form.name.trim() !== this.store.profile.name ||
        this.form.email.trim().toLowerCase() !== this.store.profile.email ||
        this.form.avatarColor !== this.store.profile.avatarColor
      )
    },
  },
  methods: {
    openPalette() {
      this.draftColor = this.form.avatarColor.toLowerCase()
      this.paletteOpen = true
    },
    applyColor() {
      this.form.avatarColor = this.draftColor
      this.paletteOpen = false
    },
    selectFile(event: Event) {
      this.transferMessage = ''
      this.transferError = ''
      this.transferFile = (event.target as HTMLInputElement).files?.[0] ?? null
      if (this.transferFile && this.transferFile.size > 10 * 1024 * 1024) {
        this.transferError = 'Размер файла превышает 10 МБ.'
        this.transferFile = null
      }
    },
    async exportData() {
      this.transferBusy = true
      this.transferError = ''
      this.transferMessage = ''
      try {
        const response = await apiModule.get<ApiResponse<unknown>>('transfer', { notify: false })
        const blob = new Blob([JSON.stringify(response.data)], { type: 'application/json' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `tripper-${new Date().toISOString().slice(0, 10)}.json`
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        if (blob.size > 10 * 1024 * 1024)
          this.transferError = 'Файл скачан, но превышает лимит импорта 10 МБ.'
      } catch {
        this.transferError = 'Не удалось скачать данные.'
      } finally {
        this.transferBusy = false
      }
    },
    async importData() {
      if (!this.transferFile || this.transferBusy) return
      this.transferBusy = true
      this.transferError = ''
      this.transferMessage = ''
      const id = this.store.userId
      try {
        const data = JSON.parse(await this.transferFile.text())
        if (data?.format !== 'tripper' || data.version !== 1) {
          this.transferError = 'Выберите файл Tripper поддерживаемой версии.'
          return
        }
        const response = await apiModule.post<
          ApiResponse<{ trips: number; places: number; checklists: number }>
        >('transfer', data, { notify: false, timeout: 120000 })
        if (this.store.userId !== id) return
        this.transferFile = null
        const input = this.$refs.transferInput as HTMLInputElement
        if (input) input.value = ''
        const counts = response.data
        this.transferMessage = `Импорт завершён. Поездок — ${counts.trips}, мест — ${counts.places}, чек-листов — ${counts.checklists}.`
        await this.store.loadData({ ...this.store.profile, id }, true)
      } catch (error) {
        if (this.transferMessage) this.transferError = 'Обновите страницу, чтобы увидеть изменения.'
        else if (error instanceof SyntaxError)
          this.transferError = 'Некорректный JSON. Проверьте файл.'
        else
          this.transferError =
            'Не удалось подтвердить импорт. Проверьте файл и данные аккаунта перед повторной попыткой.'
      } finally {
        this.transferBusy = false
      }
    },
    openAccountDeletion() {
      this.deletionPassword = ''
      this.deletionError = ''
      this.accountDeletionOpen = true
    },
    closeAccountDeletion() {
      if (this.accountDeleting) return
      this.accountDeletionOpen = false
      this.deletionPassword = ''
      this.deletionError = ''
    },
    async deleteAccount() {
      if (this.accountDeleting || !this.deletionPassword) return
      this.accountDeleting = true
      this.deletionError = ''
      try {
        await apiModule.request<void>(
          'DELETE',
          'users/me',
          {
            currentPassword: this.deletionPassword,
          },
          { notify: false },
        )
        apiModule.resetCsrf()
        deleteChanges(this.store.userId)
        this.store.clearData()
        this.accountDeletionOpen = false
        this.deletionPassword = ''
        await this.router.replace('/login')
        this.$utilsStore.notify('Аккаунт удалён', 'success')
      } catch (error) {
        this.deletionError = error instanceof Error ? error.message : 'Не удалось удалить аккаунт.'
      } finally {
        this.accountDeleting = false
      }
    },
    async addCategory(domain: CategoryDomain) {
      const form = this.categoryForms[domain]
      if (form.saving) return
      form.error = ''
      const name = form.name.trim()
      if (!name || name.length > 80) {
        form.error = 'Укажите название категории: от 1 до 80 символов.'
        return
      }
      const exists = this.store.categories[domain].some(
        (category) => category.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
      if (exists) {
        form.error = 'Категория с таким названием уже существует.'
        return
      }

      form.saving = true
      try {
        await this.$travelStore.addCategory(domain, name)
        form.name = ''
        this.$utilsStore.notify('Категория добавлена', 'success')
      } catch (error) {
        form.error = error instanceof Error ? error.message : 'Не удалось добавить категорию.'
      } finally {
        form.saving = false
      }
    },
    async toSaveProfile() {
      if (this.profileSaving || !this.isProfileChanged) return
      this.profileError = ''

      const name = this.form.name.trim()
      const email = this.form.email.trim().toLowerCase()
      if (!name || !email) {
        this.profileError = 'Укажите имя и электронную почту.'
        return
      }

      this.profileSaving = true
      try {
        await this.$travelStore.saveProfile({
          name,
          email,
          avatarColor: this.form.avatarColor,
        })

        this.form = { ...this.store.profile }
        this.$utilsStore.notify('Профиль сохранён', 'success')
      } catch (error) {
        this.profileError = error instanceof Error ? error.message : 'Не удалось сохранить профиль.'
      } finally {
        this.profileSaving = false
      }
    },
    customCategories(domain: CategoryDomain) {
      return this.store.categoryRecords.filter(
        (category) => category.domain === domain && category.ownerId === this.store.userId,
      )
    },
    async removeCategory(category: Category) {
      if (this.deletingCategory) return
      const form = this.categoryForms[category.domain]
      if (form.saving) return
      form.error = ''
      this.deletingCategory = category.id
      try {
        await this.store.deleteCategory(category.id)
        this.$utilsStore.notify('Категория удалена', 'success')
      } catch (error) {
        form.error = error instanceof Error ? error.message : 'Не удалось удалить категорию.'
      } finally {
        this.deletingCategory = ''
      }
    },
    async toLogout() {
      await apiModule.post('auth/logout')
      this.store.clearData()
      this.router.push('/')
    },
    clearPasswordForm() {
      this.passwordForm.next = ''
      this.passwordForm.confirmation = ''
      this.passwordForm.current = ''
    },
    async toChangePassword() {
      if (this.passwordSaving) return
      this.passwordError = ''
      if (this.passwordForm.next !== this.passwordForm.confirmation) {
        this.passwordError = 'Пароли не совпадают'
        return
      }
      if (!this.isPasswordFormFilled) return

      this.passwordSaving = true
      try {
        await apiModule.patch<void>(
          'users/me/password',
          {
            currentPassword: this.passwordForm.current,
            newPassword: this.passwordForm.next,
          },
          { notify: false },
        )
        this.clearPasswordForm()
        this.$utilsStore.notify('Пароль успешно изменён', 'success')
      } catch (error) {
        this.passwordError = error instanceof Error ? error.message : 'Не удалось изменить пароль.'
      } finally {
        this.passwordSaving = false
      }
    },
  },
})
</script>
