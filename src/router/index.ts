import { restoreTravel, offline } from '@/stores/offline'
import { authRedirect } from './authRedirect'
import { createRouter, createWebHistory } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import TripLayout from '@/components/trip/TripLayout/TripLayout.vue'
import apiModule, { ApiError } from '@/api/apiModule.ts'
import { useTravelStore } from '@/stores/travel'
import type { ApiProfile } from '@/types/travelApi.types'
import type { ApiResponse } from '@/api/apiModule'
import { useUtilsStore } from '@/stores/utils.ts'
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: (to) => (to.hash ? { el: to.hash, top: 24 } : { top: 0 }),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/pages/Home/HomePage.vue'),
      meta: { title: 'Свои планы. Свои путешествия.' },
    },
    {
      path: '/:section(trips|places|checklists|expenses|archive|settings|ui-kit|api-docs)/:rest(.*)*',
      redirect: (to) => ({ path: `/dashboard${to.path}`, query: to.query, hash: to.hash }),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/Auth/Login/LoginPage.vue'),
      meta: { title: 'Вход', guestOnly: true },
    },
    {
      path: '/registration',
      name: 'registration',
      component: () => import('@/pages/Auth/Registration/RegistrationPage.vue'),
      meta: { title: 'Регистрация', guestOnly: true },
    },
    {
      path: '/join/:token',
      name: 'join',
      component: () => import('@/pages/Trips/Join/JoinPage.vue'),
      meta: { title: 'Приглашение' },
    },
    {
      path: '/dashboard',
      component: AppLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/pages/Trips/List/TripsPage.vue'),
          meta: { section: 'Главная', title: 'Мои поездки' },
        },
        {
          path: 'trips',
          name: 'trips',
          component: () => import('@/pages/Trips/List/TripsPage.vue'),
          meta: { section: 'Поездки', title: 'Мои поездки' },
        },
        {
          path: 'trips/new',
          name: 'trip-create',
          component: () => import('@/pages/Trips/Create/CreateTripPage.vue'),
          meta: { section: 'Поездки', title: 'Новая поездка' },
        },
        {
          path: 'trips/:tripId/edit',
          name: 'trip-edit',
          component: () => import('@/pages/Trips/Edit/EditTripPage.vue'),
          meta: { section: 'Поездки', title: 'Редактирование' },
        },
        {
          path: 'trips/:tripId',
          component: TripLayout,
          meta: { section: 'Поездки' },
          children: [
            {
              path: '',
              redirect: (to) => ({
                name: 'trip-plan',
                params: { tripId: to.params.tripId },
                query: to.query,
                hash: to.hash,
              }),
            },
            {
              path: 'overview',
              redirect: (to) => ({
                name: 'trip-plan',
                params: { tripId: to.params.tripId },
                query: to.query,
                hash: to.hash,
              }),
            },
            {
              path: 'today',
              name: 'trip-today',
              component: () => import('@/pages/Trips/Today/TodayPage.vue'),
              meta: { title: 'Сегодня' },
            },
            {
              path: 'plan',
              name: 'trip-plan',
              component: () => import('@/pages/Trips/Plan/PlanPage.vue'),
              meta: { title: 'План поездки' },
            },
            {
              path: 'places',
              name: 'trip-places',
              redirect: '/dashboard/places',
            },
            {
              path: 'checklists',
              name: 'trip-checklists',
              component: () => import('@/pages/Checklists/ChecklistsPage.vue'),
              meta: { title: 'Чек-листы поездки' },
            },
            {
              path: 'expenses',
              name: 'trip-expenses',
              component: () => import('@/pages/Expenses/ExpensesPage.vue'),
              meta: { title: 'Расходы поездки' },
            },
            {
              path: 'participants',
              name: 'trip-participants',
              component: () => import('@/pages/Trips/Participants/ParticipantsPage.vue'),
              meta: { title: 'Участники' },
            },
            {
              path: 'information',
              redirect: (to) => ({
                name: 'trip-plan',
                params: { tripId: to.params.tripId },
                query: to.query,
                hash: to.hash,
              }),
            },
            {
              path: 'events/new',
              name: 'event-create',
              component: () => import('@/pages/Trips/Event/EventPage.vue'),
              meta: { title: 'Новое событие' },
            },
            {
              path: 'events/:eventId',
              name: 'event-detail',
              component: () => import('@/pages/Trips/Event/EventPage.vue'),
              meta: { title: 'Событие' },
            },
            {
              path: 'events/:eventId/edit',
              name: 'event-edit',
              component: () => import('@/pages/Trips/Event/EventPage.vue'),
              meta: { title: 'Редактирование события' },
            },
          ],
        },
        {
          path: 'places',
          name: 'places',
          component: () => import('@/pages/Places/PlacesPage.vue'),
          meta: { section: 'Места', title: 'Сохранённые места' },
        },
        {
          path: 'checklists',
          name: 'checklists',
          component: () => import('@/pages/Checklists/ChecklistsPage.vue'),
          meta: { section: 'Чек-листы', title: 'Чек-листы' },
        },
        {
          path: 'expenses',
          name: 'expenses',
          component: () => import('@/pages/Expenses/ExpensesPage.vue'),
          meta: { section: 'Расходы', title: 'Расходы' },
        },
        {
          path: 'archive',
          name: 'archive',
          component: () => import('@/pages/Trips/Archive/ArchivePage.vue'),
          meta: { section: 'Архив', title: 'Архив' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/pages/Settings/SettingsPage.vue'),
          meta: { section: 'Настройки', title: 'Настройки профиля' },
        },
        {
          path: 'ui-kit',
          name: 'ui-kit',
          component: () => import('@/pages/UiKit/UiKitPage.vue'),
          meta: { section: 'UI Kit', title: 'Библиотека компонентов' },
        },
        {
          path: 'api-docs',
          name: 'api-docs',
          component: () => import('@/pages/ApiDocs/ApiDocsPage.vue'),
          meta: { section: 'API docs', title: 'API и модель данных' },
        },
        {
          path: ':pathMatch(.*)*',
          name: 'not-found',
          component: () => import('@/pages/NotFound/NotFoundPage.vue'),
          meta: { title: 'Страница не найдена' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      component: AppLayout,
      children: [
        {
          path: '',
          component: () => import('@/pages/NotFound/NotFoundPage.vue'),
          meta: { title: 'Страница не найдена' },
        },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  const requiresAuth = to.matched.some((item) => item.meta.requiresAuth)

  const guestOnly = to.matched.some((item) => item.meta.guestOnly)

  if (!requiresAuth && !guestOnly) return true

  try {
    if (!navigator.onLine) throw new ApiError('Нет подключения к сети.')
    const response = await apiModule.get<ApiResponse<ApiProfile>>('users/me', { notify: false })
    if (guestOnly) return authRedirect(to.query.redirect)

    await useTravelStore().loadData(response.data, offline.value)
    offline.value = false
    return true
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      useTravelStore().clearData()
      if (guestOnly) return true

      return {
        name: 'login',
        query: { redirect: to.fullPath },
      }
    }

    if (
      error instanceof ApiError &&
      (['NETWORK_ERROR', 'TIMEOUT'].includes(error.code) || [502, 503, 504].includes(error.status))
    ) {
      if (guestOnly) return true
      if (await restoreTravel(useTravelStore()).catch(() => false)) return true
      return { name: 'login', query: { redirect: to.fullPath } }
    }
    useUtilsStore().notify(
      error instanceof Error ? error.message : 'Не удалось загрузить данные.',
      'error',
    )

    return false
  }
})

router.afterEach((to) => {
  document.title = `${to.meta.title || 'Путешествия'} — Tripper`
})
export default router
