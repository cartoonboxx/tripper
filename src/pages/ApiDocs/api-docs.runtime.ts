import type { CurrentApiRoute } from './ApiDocs.types'

// Route paths and status codes checked against the current NestJS controllers.
export const currentRoutes: CurrentApiRoute[] = [
  {
    method: 'GET',
    path: '/',
    status: 200,
    source: 'api/src/app.controller.ts',
    handler: 'getHello',
    description: 'Проверочный ответ Hello World!',
  },
  {
    method: 'POST',
    path: '/places',
    status: 201,
    source: 'api/src/places/places.controller.ts',
    handler: 'create',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/places',
    status: 200,
    source: 'api/src/places/places.controller.ts',
    handler: 'findAll',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/places/:id',
    status: 200,
    source: 'api/src/places/places.controller.ts',
    handler: 'findOne',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'PATCH',
    path: '/places/:id',
    status: 200,
    source: 'api/src/places/places.controller.ts',
    handler: 'update',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'DELETE',
    path: '/places/:id',
    status: 200,
    source: 'api/src/places/places.controller.ts',
    handler: 'remove',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'POST',
    path: '/categories',
    status: 201,
    source: 'api/src/categories/categories.controller.ts',
    handler: 'create',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/categories',
    status: 200,
    source: 'api/src/categories/categories.controller.ts',
    handler: 'findAll',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/categories/:id',
    status: 200,
    source: 'api/src/categories/categories.controller.ts',
    handler: 'findOne',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'PATCH',
    path: '/categories/:id',
    status: 200,
    source: 'api/src/categories/categories.controller.ts',
    handler: 'update',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'DELETE',
    path: '/categories/:id',
    status: 200,
    source: 'api/src/categories/categories.controller.ts',
    handler: 'remove',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'POST',
    path: '/checklists',
    status: 201,
    source: 'api/src/checklists/checklists.controller.ts',
    handler: 'create',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/checklists',
    status: 200,
    source: 'api/src/checklists/checklists.controller.ts',
    handler: 'findAll',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/checklists/:id',
    status: 200,
    source: 'api/src/checklists/checklists.controller.ts',
    handler: 'findOne',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'PATCH',
    path: '/checklists/:id',
    status: 200,
    source: 'api/src/checklists/checklists.controller.ts',
    handler: 'update',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'DELETE',
    path: '/checklists/:id',
    status: 200,
    source: 'api/src/checklists/checklists.controller.ts',
    handler: 'remove',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'POST',
    path: '/sessions',
    status: 201,
    source: 'api/src/sessions/sessions.controller.ts',
    handler: 'create',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/sessions',
    status: 200,
    source: 'api/src/sessions/sessions.controller.ts',
    handler: 'findAll',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/sessions/:id',
    status: 200,
    source: 'api/src/sessions/sessions.controller.ts',
    handler: 'findOne',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'PATCH',
    path: '/sessions/:id',
    status: 200,
    source: 'api/src/sessions/sessions.controller.ts',
    handler: 'update',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'DELETE',
    path: '/sessions/:id',
    status: 200,
    source: 'api/src/sessions/sessions.controller.ts',
    handler: 'remove',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'POST',
    path: '/media',
    status: 201,
    source: 'api/src/media/media.controller.ts',
    handler: 'create',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/media',
    status: 200,
    source: 'api/src/media/media.controller.ts',
    handler: 'findAll',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'GET',
    path: '/media/:id',
    status: 200,
    source: 'api/src/media/media.controller.ts',
    handler: 'findOne',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'PATCH',
    path: '/media/:id',
    status: 200,
    source: 'api/src/media/media.controller.ts',
    handler: 'update',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
  {
    method: 'DELETE',
    path: '/media/:id',
    status: 200,
    source: 'api/src/media/media.controller.ts',
    handler: 'remove',
    description:
      'Контроллер-заглушка: сервис возвращает строку, сохранение данных и проверка прав не реализованы.',
  },
]
