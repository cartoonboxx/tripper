<template>
  <div :class="style.appLayout">
    <aside :class="style.sidebar">
      <AppLink
        to="/dashboard"
        :class="style.brand">
        Tripper
        <span :class="style.brandDot">.</span>
      </AppLink>
      <nav :class="style.mainNavigation">
        <AppLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.to"
          :class="{ [style.isCurrent || '']: isCurrent(item.to) }">
          <component
            :is="item.icon"
            :size="22" />
          <span>{{ item.label }}</span>
        </AppLink>
      </nav>
      <div :class="style.sidebarBottom">
        <div :class="style.sidebarTip">
          <span :class="style.tipIcon">
            <PhCompass :size="24" />
          </span>
          <strong>Хорошие поездки начинаются с плана</strong>
          <p>Соберите всё важное в одном месте.</p>
          <AppLink to="/dashboard/trips">
            К путешествиям
            <PhArrowRight :size="18" />
          </AppLink>
        </div>

        <AppLink
          to="/dashboard/settings"
          :class="style.settingsLink">
          <PhGearSix :size="22" />
          Настройки
        </AppLink>
      </div>
    </aside>
    <div :class="style.appMain">
      <header :class="style.topbar">
        <AppLink
          to="/dashboard"
          :class="style.mobileBrand">
          Tripper
          <span>.</span>
        </AppLink>
        <div :class="style.topbarBreadcrumb">
          <span>Навигация</span>
          <PhCaretRight :size="16" />
          <span :class="style.breadcrumbCurrent">{{ route.meta.section || 'Поездки' }}</span>
        </div>
        <div :class="style.topbarActions">
          <span :class="style.localTime">
            <PhSun :size="18" />
            Время планировать новое
          </span>
          <span :class="style.topbarDivider" />
          <FloatingPopup
            v-model:open="userPopup"
            placement="bottom-end">
            <template #target>
              <button
                type="button"
                :class="[style.profileButton, userPopup && style.isOpen]">
                <Avatar
                  :class="style.profileAvatar"
                  :name="store.profile.name || 'Профиль'"
                  :color="store.profile.avatarColor" />
                <span :class="style.profileName">{{ store.profile.name || 'Профиль' }}</span>
                <PhCaretDown
                  :size="16"
                  :class="[style.profileCaret, userPopup && style.isOpen]" />
              </button>
            </template>
            <template #default="{ close }">
              <Button
                to="/dashboard/settings"
                variant="ghost"
                @click="close">
                <PhUser :size="20" />
                Открыть профиль
              </Button>
              <Button
                @click="toLogout"
                variant="danger">
                <PhSignOut :size="20" />
                Выйти
              </Button>
            </template>
          </FloatingPopup>
        </div>
      </header>
      <div
        v-if="offline || pending || updateReady"
        :class="style.offlineBanner">
        <PhWifiSlash
          v-if="offline"
          :size="20" />
        <span v-if="offline">Вы офлайн.</span>
        <span v-if="pending">Изменения чек-листов ожидают синхронизации</span>
        <Button
          v-if="updateReady"
          size="sm"
          @click="applyUpdate(true)">
          Обновить Tripper
        </Button>
      </div>
      <main :class="style.mainContent"><RouterView /></main>
      <footer :class="style.appFooter">
        <span>Tripper — больше впечатлений, меньше забот</span>
        <span>Планируйте. Исследуйте. Вдохновляйтесь.</span>
      </footer>
    </div>
    <MobileNavigation />
  </div>
</template>

<script lang="ts">
import { offline, pending } from '@/stores/offline'
import { applyUpdate, updateReady } from '@/pwa'
import sharedStyle from '@/styles/shared.module.scss'
import style from './AppLayout.module.scss'
import { defineComponent } from 'vue'
import {
  PhCode,
  PhSquaresFour,
  PhCaretDown,
  PhCaretRight,
  PhCompass,
  PhGearSix,
  PhArrowRight,
  PhSun,
  PhWifiSlash,
  PhUser,
  PhSignOut,
} from '@phosphor-icons/vue'
import { Button, Avatar, Modal, FloatingPopup } from '@/components/ui'
import MobileNavigation from './MobileNavigation/MobileNavigation.vue'
import { navigation } from '@/data/navigation.data'
import { useTravelStore } from '@/stores/travel'
import { markRawValue } from '@/utils/markRawValue'
import apiModule from '@/api/apiModule.ts'

export default defineComponent({
  name: 'AppLayout',
  components: {
    PhCode,
    FloatingPopup,
    PhSquaresFour,
    PhCaretDown,
    PhCaretRight,
    PhCompass,
    PhGearSix,
    PhArrowRight,
    PhSun,
    PhWifiSlash,
    PhUser,
    PhSignOut,
    Button,
    Avatar,
    Modal,
    MobileNavigation,
  },
  data() {
    return {
      sharedStyle,
      style,
      userPopup: false,
      offline,
      pending,
      applyUpdate,
      updateReady,
      PhCaretDown: markRawValue(PhCaretDown),
      PhCaretRight: markRawValue(PhCaretRight),
      PhCompass: markRawValue(PhCompass),
      PhGearSix: markRawValue(PhGearSix),
      PhArrowRight: markRawValue(PhArrowRight),
      PhSun: markRawValue(PhSun),
      PhWifiSlash: markRawValue(PhWifiSlash),
      navigation: markRawValue(navigation),
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    route() {
      return this.$route
    },
  },
  watch: {
    '$route.fullPath'() {
      this.userPopup = false
    },
  },
  methods: {
    isCurrent(to: string) {
      return to === '/dashboard' ? this.route.path === '/dashboard' : this.route.path.startsWith(to)
    },
    async toLogout() {
      await apiModule.post('auth/logout')
      this.store.clearData()
      this.$router.push('/')
    },
  },
})
</script>
