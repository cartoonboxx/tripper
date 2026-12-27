import type { ApiEndpoint, OrmTable } from './ApiDocs.types'

export const endpoints: ApiEndpoint[] = [
  {
    id: 'saveAnalysisExpenses',
    group: '/trips',
    method: 'POST',
    path: '/trips/{tripId}/expenses/from-analysis',
    summary: 'Сохранить анализ поездки в расходы',
    description:
      'Переносит актуальные сохранённые оценки всех дней с событиями одной транзакцией. Суммы берутся с сервера. Пропускает нулевые суммы и уже перенесённые события; ручные правки расходов сохраняются. Недостающий, неполный или устаревший расчёт возвращает 409 без частичного сохранения. Требуется CSRF-токен.',
    access: 'Организатор',
    status: 200,
    response: {
      data: [
        {
          id: '70000000-0000-4000-8000-000000000001',
          tripId: '20000000-0000-4000-8000-000000000001',
          title: 'Музей',
          amount: '850.00',
          categoryId: null,
          currency: 'RUB',
        },
      ],
      meta: { created: 1, skipped: 0 },
    },
  },
  {
    id: 'operation1',
    group: '/auth',
    method: 'GET',
    path: '/auth/csrf',
    summary: 'Получить CSRF-токен',
    description:
      'Выдаёт токен и CSRF-cookie до входа. Передавайте токен в X-CSRF-Token при изменяющих запросах.',
    access: 'Публичный',
    status: 200,
    public: true,
    responseSchema: 'CsrfResponse',
    response: {
      data: {
        token: '<csrf-token>',
      },
    },
  },
  {
    id: 'operation2',
    group: '/auth',
    method: 'POST',
    path: '/auth/registration',
    summary: 'Создать аккаунт',
    description:
      'Создаёт пользователя и серверную сессию; Set-Cookie устанавливает tripper_session. accepted должен быть true.',
    access: 'Публичный',
    status: 201,
    public: true,
    requestSchema: 'RegistrationRequest',
    responseSchema: 'UserResponse',
    request: {
      name: 'Анна',
      email: 'anna@example.com',
      password: '<password>',
      accepted: true,
    },
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Анна',
        email: 'anna@example.com',
        avatarColor: '#376B59',
      },
    },
  },
  {
    id: 'operation3',
    group: '/auth',
    method: 'POST',
    path: '/auth/login',
    summary: 'Войти',
    description:
      'Проверяет пароль на сервере, обновляет сессию и CSRF-токен. Неверные учётные данные возвращают 401.',
    access: 'Публичный',
    status: 200,
    public: true,
    requestSchema: 'LoginRequest',
    responseSchema: 'UserResponse',
    request: {
      email: 'anna@example.com',
      password: '<password>',
    },
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Анна',
        email: 'anna@example.com',
        avatarColor: '#376B59',
      },
    },
  },
  {
    id: 'operation4',
    group: '/auth',
    method: 'POST',
    path: '/auth/logout',
    summary: 'Завершить сессию',
    description: 'Отзывает текущую сессию и очищает cookie.',
    access: 'Авторизованный пользователь',
    status: 204,
  },
  {
    id: 'operation5',
    group: '/users',
    method: 'GET',
    path: '/users/me',
    summary: 'Текущий пользователь',
    description: 'Имя, почта и цвет аватара. Хеши паролей и токенов не возвращаются.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'UserResponse',
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Анна',
        email: 'anna@example.com',
        avatarColor: '#376B59',
      },
    },
  },
  {
    id: 'operation6',
    group: '/users',
    method: 'PATCH',
    path: '/users/me',
    summary: 'Обновить профиль',
    description:
      'Изменяет имя, почту и avatarColor. Email нормализуется, цвет проверяется по формату #RRGGBB.',
    access: 'Авторизованный пользователь',
    status: 200,
    requestSchema: 'ProfilePatch',
    responseSchema: 'UserResponse',
    request: {
      name: 'Анна',
    },
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Анна',
        email: 'anna@example.com',
        avatarColor: '#376B59',
      },
    },
  },
  {
    id: 'deleteAccount',
    group: '/users',
    method: 'DELETE',
    path: '/users/me',
    summary: 'Удалить аккаунт',
    description:
      'Безвозвратно удаляет аккаунт, личные данные и созданные пользователем поездки для всех участников. Завершает все сеансы и очищает cookie. Требует текущий пароль и CSRF.',
    access: 'Авторизованный пользователь',
    status: 204,
    requestSchema: 'DeleteAccount',
    request: { currentPassword: '<current-password>' },
  },
  {
    id: 'operation7',
    group: '/users',
    method: 'PATCH',
    path: '/users/me/password',
    summary: 'Изменить пароль',
    description:
      'Проверяет текущий пароль, сохраняет новый хеш и отзывает остальные сессии. Пароли не хранятся в localStorage серверной версии.',
    access: 'Авторизованный пользователь',
    status: 204,
    requestSchema: 'PasswordPatch',
    request: {
      currentPassword: '<current-password>',
      newPassword: '<new-password>',
    },
  },
  {
    id: 'operation8',
    group: '/trips',
    method: 'GET',
    path: '/trips',
    summary: 'Список поездок',
    description:
      'Возвращает поездки текущего участника, сортировка startDate ASC, id ASC. Все даты передаются без часового пояса. Клиент вычисляет статус по датам и получает archived с сервера. role берётся из trip_members.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'TripList',
    query: [
      {
        name: 'status',
        in: 'query',
        description: 'Статус',
        schema: {
          type: 'string',
          enum: ['upcoming', 'active'],
        },
      },
      {
        name: 'search',
        in: 'query',
        description: 'Поиск по названию',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '20000000-0000-4000-8000-000000000001',
          createdById: '10000000-0000-4000-8000-000000000001',
          name: 'Флоренция',
          country: 'Италия',
          startDate: '2026-11-10',
          endDate: '2026-11-15',
          notes: 'Билеты в Уффици куплены',
          photo: '',
          archived: false,
          role: 'organizer',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation9',
    group: '/trips',
    method: 'POST',
    path: '/trips',
    summary: 'Создать поездку',
    description:
      'Создаёт поездку и членство organizer в одной транзакции. endDate не раньше startDate. photo — одна строка с URL или путём.',
    access: 'Авторизованный пользователь',
    status: 201,
    requestSchema: 'TripCreate',
    responseSchema: 'TripResponse',
    request: {
      name: 'Флоренция',
      country: 'Италия',
      startDate: '2026-11-10',
      endDate: '2026-11-15',
    },
    response: {
      data: {
        id: '20000000-0000-4000-8000-000000000001',
        createdById: '10000000-0000-4000-8000-000000000001',
        name: 'Флоренция',
        country: 'Италия',
        startDate: '2026-11-10',
        endDate: '2026-11-15',
        notes: 'Билеты в Уффици куплены',
        photo: '',
        archived: false,
        role: 'organizer',
      },
    },
  },
  {
    id: 'operation10',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}',
    summary: 'Получить поездку',
    description: 'Доступ проверяется по членству, включая архивные поездки.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'TripResponse',
    response: {
      data: {
        id: '20000000-0000-4000-8000-000000000001',
        createdById: '10000000-0000-4000-8000-000000000001',
        name: 'Флоренция',
        country: 'Италия',
        startDate: '2026-11-10',
        endDate: '2026-11-15',
        notes: 'Билеты в Уффици куплены',
        photo: '',
        archived: false,
        role: 'organizer',
      },
    },
  },
  {
    id: 'operation11',
    group: '/trips',
    method: 'PATCH',
    path: '/trips/{tripId}',
    summary: 'Изменить поездку',
    description:
      'Изменяет поля поездки. Если конец поездки раньше начала, сервер возвращает 422. Организатор может передать archived для архивации или восстановления поездки.',
    access: 'Организатор',
    status: 200,
    requestSchema: 'TripPatch',
    responseSchema: 'TripResponse',
    request: {
      notes: 'Новые заметки',
      archived: true,
    },
    response: {
      data: {
        id: '20000000-0000-4000-8000-000000000001',
        createdById: '10000000-0000-4000-8000-000000000001',
        name: 'Флоренция',
        country: 'Италия',
        startDate: '2026-11-10',
        endDate: '2026-11-15',
        notes: 'Новые заметки',
        photo: '',
        archived: true,
        role: 'organizer',
      },
    },
  },
  {
    id: 'operation12',
    group: '/trips',
    method: 'DELETE',
    path: '/trips/{tripId}',
    summary: 'Удалить поездку',
    description:
      'Каскадно удаляет события, расходы, участников, приглашения, списки поездки и расчёты ИИ. Личные места и личные чек-листы с trip_id=NULL остаются.',
    access: 'Организатор',
    status: 204,
  },
  {
    id: 'operation13',
    group: '/places',
    method: 'GET',
    path: '/places',
    summary: 'Библиотека мест',
    description:
      'Личная библиотека сохранённых мест. Место можно выбрать при создании или редактировании события поездки.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'PlaceList',
    query: [
      {
        name: 'search',
        in: 'query',
        description: 'Поиск по имени и адресу',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'categoryId',
        in: 'query',
        description: 'ID категории',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '30000000-0000-4000-8000-000000000001',
          ownerId: '10000000-0000-4000-8000-000000000001',
          name: 'Сады Боболи',
          categoryId: '60000000-0000-4000-8000-000000000001',
          address: 'Piazza de’ Pitti, 1',
          latitude: '43.7629',
          longitude: '11.2489',
          description: 'Зелёные аллеи и вид на город',
          photo: '/photos/museum.jpg',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation14',
    group: '/places',
    method: 'POST',
    path: '/places',
    summary: 'Сохранить место',
    description:
      'Создаёт личное место. Связь с поездкой возникает только через событие с placeId. latitude/longitude — decimal-строки, либо обе null. Домен категории places проверяется составным FK. photo — одна строка.',
    access: 'Авторизованный пользователь',
    status: 201,
    requestSchema: 'PlaceCreate',
    responseSchema: 'PlaceResponse',
    request: {
      name: 'Сады Боболи',
      categoryId: '60000000-0000-4000-8000-000000000001',
      address: 'Piazza de’ Pitti, 1',
      latitude: '43.7629',
      longitude: '11.2489',
      description: 'Зелёные аллеи и вид на город',
    },
    response: {
      data: {
        id: '30000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        name: 'Сады Боболи',
        categoryId: '60000000-0000-4000-8000-000000000001',
        address: 'Piazza de’ Pitti, 1',
        latitude: '43.7629',
        longitude: '11.2489',
        description: 'Зелёные аллеи и вид на город',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation15',
    group: '/places',
    method: 'GET',
    path: '/places/{placeId}',
    summary: 'Получить место',
    description:
      'Владелец или участник поездки, событие которой ссылается на это место через placeId. Личные места других пользователей не раскрываются.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'PlaceResponse',
    response: {
      data: {
        id: '30000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        name: 'Сады Боболи',
        categoryId: '60000000-0000-4000-8000-000000000001',
        address: 'Piazza de’ Pitti, 1',
        latitude: '43.7629',
        longitude: '11.2489',
        description: 'Зелёные аллеи и вид на город',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation16',
    group: '/places',
    method: 'PATCH',
    path: '/places/{placeId}',
    summary: 'Изменить место',
    description:
      'Редактирует место владельца. photo содержит только собственную фотографию места. Отображение фото места в событии выполняется клиентом.',
    access: 'Владелец места',
    status: 200,
    requestSchema: 'PlacePatch',
    responseSchema: 'PlaceResponse',
    request: {
      description: 'Купить билеты заранее',
    },
    response: {
      data: {
        id: '30000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        name: 'Сады Боболи',
        categoryId: '60000000-0000-4000-8000-000000000001',
        address: 'Piazza de’ Pitti, 1',
        latitude: '43.7629',
        longitude: '11.2489',
        description: 'Зелёные аллеи и вид на город',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation17',
    group: '/places',
    method: 'DELETE',
    path: '/places/{placeId}',
    summary: 'Удалить место',
    description:
      'plan_events.place_id становится NULL. Событие, текстовая подпись места и собственное photo сохраняются.',
    access: 'Владелец места',
    status: 204,
  },
  {
    id: 'operation21',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/events',
    summary: 'План по дням',
    description:
      'Сортировка startDate ASC, startTime ASC, id ASC. day — календарная дата начала события без преобразования часового пояса. Место задаётся через placeId события; отдельного списка привязок к поездке нет. Категорию связанного места клиент получает из Place.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'EventList',
    query: [
      {
        name: 'day',
        in: 'query',
        description: 'Календарная дата начала события (YYYY-MM-DD), без часового пояса',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          tripId: '20000000-0000-4000-8000-000000000001',
          title: 'Прогулка в саду',
          placeId: '30000000-0000-4000-8000-000000000001',
          placeLabelSnapshot: '',
          startDate: '2026-11-11',
          startTime: '14:35',
          endDate: '2026-11-11',
          endTime: '15:35',
          description: 'Встретиться у входа',
          photo: '/photos/museum.jpg',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation22',
    group: '/trips',
    method: 'POST',
    path: '/trips/{tripId}/events',
    summary: 'Создать событие',
    description:
      'Создаёт событие с startDate/startTime и endDate/endTime без часового пояса. Окончание строго позже начала. Сервис проверяет диапазон поездки и доступ к placeId: своё место или место, уже используемое событием этой поездки. При выборе места его название сохраняется в placeLabelSnapshot. photo — собственное фото события.',
    access: 'Организатор',
    status: 201,
    requestSchema: 'EventCreate',
    responseSchema: 'EventResponse',
    request: {
      title: 'Прогулка в саду',
      placeId: '30000000-0000-4000-8000-000000000001',
      startDate: '2026-11-11',
      startTime: '14:35',
      endDate: '2026-11-11',
      endTime: '15:35',
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'Прогулка в саду',
        placeId: '30000000-0000-4000-8000-000000000001',
        placeLabelSnapshot: 'Сады Боболи',
        startDate: '2026-11-11',
        startTime: '14:35',
        endDate: '2026-11-11',
        endTime: '15:35',
        description: 'Встретиться у входа',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation23',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/events/{eventId}',
    summary: 'Детали события',
    description:
      'Возвращает собственное photo события. Для отображения клиент может предпочесть фото связанного места, не копируя его в событие.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'EventResponse',
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'Прогулка в саду',
        placeId: '30000000-0000-4000-8000-000000000001',
        placeLabelSnapshot: '',
        startDate: '2026-11-11',
        startTime: '14:35',
        endDate: '2026-11-11',
        endTime: '15:35',
        description: 'Встретиться у входа',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation24',
    group: '/trips',
    method: 'PATCH',
    path: '/trips/{tripId}/events/{eventId}',
    summary: 'Изменить событие',
    description:
      'Обновляет переданные поля. Итоговые дата и время окончания должны быть позже начала. Проверяются границы поездки и доступ к новому месту. placeId=null отвязывает место и очищает подпись, если новая не передана; собственное photo сохраняется.',
    access: 'Организатор',
    status: 200,
    requestSchema: 'EventPatch',
    responseSchema: 'EventResponse',
    request: {
      startTime: '16:20',
      endTime: '17:20',
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'Прогулка в саду',
        placeId: '30000000-0000-4000-8000-000000000001',
        placeLabelSnapshot: '',
        startDate: '2026-11-11',
        startTime: '16:20',
        endDate: '2026-11-11',
        endTime: '17:20',
        description: 'Встретиться у входа',
        photo: '/photos/museum.jpg',
      },
    },
  },
  {
    id: 'operation25',
    group: '/trips',
    method: 'DELETE',
    path: '/trips/{tripId}/events/{eventId}',
    summary: 'Удалить событие',
    description:
      'Удаляет событие и его ссылку на место. Место и его фото остаются в личной библиотеке.',
    access: 'Организатор',
    status: 204,
  },
  {
    id: 'operation26',
    group: '/trips',
    method: 'PUT',
    path: '/trips/{tripId}/days/{day}/event-order',
    summary: 'Переставить события',
    description:
      'eventIds содержит все ID выбранного дня без повторов. Как в moveEvent: существующие временные слоты остаются, события занимают их в новом порядке. Переносятся начало и окончание слота, включая дату окончания после полуночи. Операция выполняется в транзакции с блокировкой поездки и событий дня. Несовпадение состава событий возвращает 409. Для событий с одинаковым началом порядок должен соответствовать сортировке по id; иначе 409.',
    access: 'Организатор',
    status: 200,
    requestSchema: 'EventReorder',
    responseSchema: 'EventList',
    request: {
      eventIds: ['40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002'],
    },
    response: {
      data: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          tripId: '20000000-0000-4000-8000-000000000001',
          title: 'Прогулка в саду',
          placeId: '30000000-0000-4000-8000-000000000001',
          placeLabelSnapshot: '',
          startDate: '2026-11-11',
          startTime: '14:35',
          endDate: '2026-11-11',
          endTime: '15:35',
          description: 'Встретиться у входа',
          photo: '/photos/museum.jpg',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation27',
    group: '/checklists',
    method: 'GET',
    path: '/checklists',
    summary: 'Личные чек-листы',
    description:
      'Только owner_id текущего пользователя. Без tripId — общая библиотека (trip_id IS NULL); с tripId — свои списки указанной поездки.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'ChecklistList',
    query: [
      {
        name: 'tripId',
        in: 'query',
        description: 'ID поездки',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '60000000-0000-4000-8000-000000000001',
          ownerId: '10000000-0000-4000-8000-000000000001',
          tripId: null,
          title: 'В дорогу',
          items: [
            {
              id: '40000000-0000-4000-8000-000000000001',
              checklistId: '10000000-0000-4000-8000-000000000001',
              title: 'Паспорт',
              checked: false,
              position: 0,
            },
          ],
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation28',
    group: '/checklists',
    method: 'POST',
    path: '/checklists',
    summary: 'Создать чек-лист',
    description:
      'owner_id назначается из сессии. Для tripId требуется членство в поездке; список остаётся личным.',
    access: 'Авторизованный пользователь',
    status: 201,
    requestSchema: 'ChecklistCreate',
    responseSchema: 'ChecklistResponse',
    request: {
      title: 'В дорогу',
    },
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        tripId: null,
        title: 'В дорогу',
        items: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            checklistId: '10000000-0000-4000-8000-000000000001',
            title: 'Паспорт',
            checked: false,
            position: 0,
          },
        ],
      },
    },
  },
  {
    id: 'operation29',
    group: '/checklists',
    method: 'GET',
    path: '/checklists/{checklistId}',
    summary: 'Получить чек-лист',
    description: 'Другие участники поездки не получают доступ к личному списку.',
    access: 'Владелец чек-листа',
    status: 200,
    responseSchema: 'ChecklistResponse',
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        tripId: null,
        title: 'В дорогу',
        items: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            checklistId: '10000000-0000-4000-8000-000000000001',
            title: 'Паспорт',
            checked: false,
            position: 0,
          },
        ],
      },
    },
  },
  {
    id: 'operation30',
    group: '/checklists',
    method: 'PATCH',
    path: '/checklists/{checklistId}',
    summary: 'Переименовать чек-лист',
    description: 'Изменяет заголовок личного списка.',
    access: 'Владелец чек-листа',
    status: 200,
    requestSchema: 'ChecklistPatch',
    responseSchema: 'ChecklistResponse',
    request: {
      title: 'Документы',
    },
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        tripId: null,
        title: 'Документы',
        items: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            checklistId: '10000000-0000-4000-8000-000000000001',
            title: 'Паспорт',
            checked: false,
            position: 0,
          },
        ],
      },
    },
  },
  {
    id: 'operation31',
    group: '/checklists',
    method: 'DELETE',
    path: '/checklists/{checklistId}',
    summary: 'Удалить чек-лист',
    description: 'Пункты удаляются каскадно.',
    access: 'Владелец чек-листа',
    status: 204,
  },
  {
    id: 'operation32',
    group: '/checklists',
    method: 'POST',
    path: '/checklists/{checklistId}/copy',
    summary: 'Скопировать в поездку',
    description:
      'Общий личный список копируется с новыми ID и checked=false. Источник сохраняется. Для копирования в поездку требуется роль организатора, как в текущем интерфейсе.',
    access: 'Владелец списка и организатор поездки',
    status: 201,
    requestSchema: 'ChecklistCopy',
    responseSchema: 'ChecklistResponse',
    request: {
      tripId: '20000000-0000-4000-8000-000000000001',
    },
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'В дорогу',
        items: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            checklistId: '10000000-0000-4000-8000-000000000001',
            title: 'Паспорт',
            checked: false,
            position: 0,
          },
        ],
      },
    },
  },
  {
    id: 'operation33',
    group: '/checklists',
    method: 'POST',
    path: '/checklists/{checklistId}/items',
    summary: 'Добавить пункт',
    description: 'Новый пункт получает следующий position и checked=false.',
    access: 'Владелец чек-листа',
    status: 201,
    requestSchema: 'ChecklistItemCreate',
    responseSchema: 'ChecklistItemResponse',
    request: {
      title: 'Паспорт',
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        checklistId: '10000000-0000-4000-8000-000000000001',
        title: 'Паспорт',
        checked: false,
        position: 0,
      },
    },
  },
  {
    id: 'operation34',
    group: '/checklists',
    method: 'PATCH',
    path: '/checklists/{checklistId}/items/{itemId}',
    summary: 'Изменить или отметить пункт',
    description: 'Нельзя изменить пункт из другого списка.',
    access: 'Владелец чек-листа',
    status: 200,
    requestSchema: 'ChecklistItemPatch',
    responseSchema: 'ChecklistItemResponse',
    request: {
      checked: true,
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        checklistId: '10000000-0000-4000-8000-000000000001',
        title: 'Паспорт',
        checked: true,
        position: 0,
      },
    },
  },
  {
    id: 'operation35',
    group: '/checklists',
    method: 'DELETE',
    path: '/checklists/{checklistId}/items/{itemId}',
    summary: 'Удалить пункт',
    description: 'Оставшиеся позиции нормализуются транзакционно.',
    access: 'Владелец чек-листа',
    status: 204,
  },
  {
    id: 'operation36',
    group: '/checklists',
    method: 'PUT',
    path: '/checklists/{checklistId}/item-order',
    summary: 'Изменить порядок пунктов',
    description:
      'itemIds содержит все пункты списка. Обновление position выполняется в транзакции.',
    access: 'Владелец чек-листа',
    status: 200,
    requestSchema: 'ItemReorder',
    responseSchema: 'ChecklistResponse',
    request: {
      itemIds: ['40000000-0000-4000-8000-000000000001'],
    },
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        tripId: null,
        title: 'В дорогу',
        items: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            checklistId: '10000000-0000-4000-8000-000000000001',
            title: 'Паспорт',
            checked: false,
            position: 0,
          },
        ],
      },
    },
  },
  {
    id: 'operation37',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/expenses',
    summary: 'Список расходов',
    description:
      'Доступен участникам поездки. Суммы — decimal-строки, не float. В текущем интерфейсе используется RUB.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'ExpenseList',
    query: [
      {
        name: 'categoryId',
        in: 'query',
        description: 'Фильтр категории',
        schema: {
          type: 'string',
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          tripId: '20000000-0000-4000-8000-000000000001',
          title: 'Билеты в музей',
          categoryId: '60000000-0000-4000-8000-000000000002',
          amount: '35.50',
          currency: 'RUB',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation38',
    group: '/trips',
    method: 'POST',
    path: '/trips/{tripId}/expenses',
    summary: 'Добавить расход',
    description:
      'Категория должна иметь domain=expenses, сумма > 0. Пока поддерживается только RUB, валютные итоги не смешиваются.',
    access: 'Организатор',
    status: 201,
    requestSchema: 'ExpenseCreate',
    responseSchema: 'ExpenseResponse',
    request: {
      title: 'Билеты в музей',
      categoryId: '60000000-0000-4000-8000-000000000002',
      amount: '35.50',
      currency: 'RUB',
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'Билеты в музей',
        categoryId: '60000000-0000-4000-8000-000000000002',
        amount: '35.50',
        currency: 'RUB',
      },
    },
  },
  {
    id: 'operation39',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/expenses/summary',
    summary: 'Итоги по категориям',
    description:
      'Сумма, количество и разбивка; учитывает categoryId и все страницы расходов, а не только текущую страницу.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'ExpenseSummaryResponse',
    response: {
      data: {
        total: '35.50',
        count: 1,
        currency: 'RUB',
        byCategory: [
          {
            categoryId: '60000000-0000-4000-8000-000000000002',
            name: 'Развлечения',
            total: '35.50',
          },
        ],
      },
    },
    query: [
      {
        name: 'categoryId',
        in: 'query',
        description: 'Фильтр категории',
        schema: {
          type: 'string',
        },
      },
    ],
  },
  {
    id: 'operation40',
    group: '/trips',
    method: 'PATCH',
    path: '/trips/{tripId}/expenses/{expenseId}',
    summary: 'Изменить расход',
    description: 'Проверяет принадлежность записи поездке и домен категории.',
    access: 'Организатор',
    status: 200,
    requestSchema: 'ExpensePatch',
    responseSchema: 'ExpenseResponse',
    request: {
      amount: '40.00',
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        title: 'Билеты в музей',
        categoryId: '60000000-0000-4000-8000-000000000002',
        amount: '40.00',
        currency: 'RUB',
      },
    },
  },
  {
    id: 'operation41',
    group: '/trips',
    method: 'DELETE',
    path: '/trips/{tripId}/expenses/{expenseId}',
    summary: 'Удалить расход',
    description: 'Итоги пересчитываются при следующем запросе.',
    access: 'Организатор',
    status: 204,
  },
  {
    id: 'operation42',
    group: '/categories',
    method: 'GET',
    path: '/categories',
    summary: 'Справочник категорий',
    description:
      'Системные и свои активные категории. Категории удалённых записей не восстанавливаются в списке выбора.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'CategoryList',
    query: [
      {
        name: 'includeHidden',
        in: 'query',
        description:
          'Включить скрытые базовые и удалённые личные категории для отображения старых записей. У них isActive=false.',
        schema: { type: 'boolean' },
      },
      {
        name: 'domain',
        in: 'query',
        description: 'Раздел',
        schema: {
          type: 'string',
          enum: ['places', 'expenses'],
        },
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          id: '60000000-0000-4000-8000-000000000001',
          ownerId: null,
          domain: 'places',
          name: 'Парк',
          isActive: true,
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation43',
    group: '/categories',
    method: 'POST',
    path: '/categories',
    summary: 'Добавить категорию',
    description:
      'Создаёт пользовательскую категорию. БД сравнивает lower(btrim(name)) отдельно среди системных категорий и среди категорий владельца в каждом домене. Запрет совпадения личной категории с системной, если потребуется, реализуется отдельно в сервисе.',
    access: 'Авторизованный пользователь',
    status: 201,
    requestSchema: 'CategoryCreate',
    responseSchema: 'CategoryResponse',
    request: {
      domain: 'places',
      name: 'Галерея',
    },
    response: {
      data: {
        id: '60000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        domain: 'places',
        name: 'Галерея',
        isActive: true,
      },
    },
  },
  {
    id: 'operation44',
    group: '/categories',
    method: 'DELETE',
    path: '/categories/{categoryId}',
    summary: 'Удалить категорию из своего списка',
    description:
      'Личная категория становится неактивной. Базовая скрывается только для текущего пользователя. Сохранённые места и расходы сохраняют название категории.',
    access: 'Авторизованный пользователь для базовых категорий, владелец для личных',
    status: 204,
  },
  {
    id: 'operation45',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/members',
    summary: 'Участники поездки',
    description:
      'Членство и роль хранятся в trip_members, имя, email и avatarColor берутся из users. Цвет общий для всех поездок пользователя.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'MemberList',
    query: [
      {
        name: 'limit',
        in: 'query',
        description: 'Размер страницы, по умолчанию 50',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 50,
        },
      },
      {
        name: 'cursor',
        in: 'query',
        description: 'Непрозрачный курсор из meta.nextCursor',
        schema: {
          type: 'string',
        },
      },
    ],
    response: {
      data: [
        {
          tripId: '10000000-0000-4000-8000-000000000001',
          userId: '10000000-0000-4000-8000-000000000001',
          name: 'Анна',
          email: 'anna@example.com',
          avatarColor: '#e5ece6',
          role: 'organizer',
        },
      ],
      meta: {
        nextCursor: null,
      },
    },
  },
  {
    id: 'operation46',
    group: '/trips',
    method: 'DELETE',
    path: '/trips/{tripId}/members/{userId}',
    summary: 'Удалить участника',
    description:
      'Нельзя удалить последнего организатора. Удаление членства немедленно прекращает доступ к поездке.',
    access: 'Организатор',
    status: 204,
  },
  {
    id: 'operation47',
    group: '/trips',
    method: 'POST',
    path: '/trips/{tripId}/invitations',
    summary: 'Создать приглашение',
    description:
      'Случайный токен вместо ID поездки. В БД хранится только хеш. Исходная ссылка возвращается только при создании; QR строится на клиенте. База ссылки задаётся APP_PUBLIC_URL (в разработке http://localhost:5173). В production настройка обязательна.',
    access: 'Организатор',
    status: 201,
    requestSchema: 'InvitationCreate',
    responseSchema: 'InvitationResponse',
    request: {
      expiresAt: '2026-12-01T12:00:00Z',
      maxUses: 10,
    },
    response: {
      data: {
        id: '40000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        createdById: '10000000-0000-4000-8000-000000000001',
        role: 'viewer',
        url: 'https://tripper.example/join/<opaque-token>',
        expiresAt: '2026-12-01T12:00:00Z',
        revokedAt: null,
        maxUses: 10,
        useCount: 0,
      },
    },
  },
  {
    id: 'operation48',
    group: '/trips',
    method: 'DELETE',
    path: '/trips/{tripId}/invitations/{invitationId}',
    summary: 'Отозвать приглашение',
    description: 'Устанавливает revoked_at; повторное принятие больше невозможно.',
    access: 'Организатор',
    status: 204,
  },
  {
    id: 'operation49',
    group: '/invitations',
    method: 'GET',
    path: '/invitations/{token}',
    summary: 'Предпросмотр приглашения',
    description:
      'Публично показывает только название, страну и даты. Не раскрывает события, заметки, расходы и участников. Недействительный токен — 404.',
    access: 'Публичный',
    status: 200,
    public: true,
    responseSchema: 'InvitationPreviewResponse',
    response: {
      data: {
        trip: {
          name: 'Флоренция',
          country: 'Италия',
          startDate: '2026-11-10',
          endDate: '2026-11-15',
        },
        role: 'viewer',
        expiresAt: '2026-12-01T12:00:00Z',
      },
    },
  },
  {
    id: 'operation50',
    group: '/invitations',
    method: 'POST',
    path: '/invitations/{token}/accept',
    summary: 'Присоединиться к поездке',
    description:
      'Авторизованный пользователь получает viewer. Уникальность trip_id + user_id исключает дубликаты; повторное принятие действительного приглашения не расходует лимит и сохраняет текущую роль. Исчерпанный лимит для нового участника — 410. Токен, срок и счётчик проверяются атомарно.',
    access: 'Авторизованный пользователь',
    status: 200,
    responseSchema: 'TripResponse',
    response: {
      data: {
        id: '20000000-0000-4000-8000-000000000001',
        createdById: '10000000-0000-4000-8000-000000000001',
        name: 'Флоренция',
        country: 'Италия',
        startDate: '2026-11-10',
        endDate: '2026-11-15',
        notes: 'Билеты в Уффици куплены',
        photo: '',
        archived: false,
        role: 'viewer',
      },
    },
  },
  {
    id: 'getDayCostEstimate',
    group: '/trips',
    method: 'GET',
    path: '/trips/{tripId}/days/{day}/cost-estimate',
    summary: 'Получить сохранённую стоимость дня',
    description:
      'Возвращает сохранённый результат и вычисляемый isCurrent по хешу актуальных событий и мест; при отсутствии результата — 404. Чтение не вызывает ИИ.',
    access: 'Участник поездки',
    status: 200,
    responseSchema: 'DayCostEstimateResponse',
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        date: '2027-05-01',
        inputHash: 'example-input-hash',
        calculationVersion: 'v1',
        providerModel: 'configured-model',
        currency: 'RUB',
        calculatedAt: '2027-01-01T10:00:00Z',
        costs: [
          {
            id: '10000000-0000-4000-8000-000000000001',
            dayCostEstimateId: '10000000-0000-4000-8000-000000000001',
            eventId: '40000000-0000-4000-8000-000000000001',
            amount: '1250.00',
          },
        ],
        total: '1250.00',
        isCurrent: true,
      },
    },
  },
  {
    id: 'calculateDayCostEstimate',
    group: '/trips',
    method: 'POST',
    path: '/trips/{tripId}/days/{day}/cost-estimate',
    summary: 'Рассчитать стоимость дня',
    description:
      'Берёт события из БД и вызывает Cloudflare Workers AI для приблизительной оценки в RUB на одного человека. Атомарно сохраняет day_cost_estimates и event_cost_estimates, обновляет calculatedAt и inputHash. Без ключей сервера — 503, некорректный ответ провайдера — 502, изменение плана во время расчёта — 409. Пустой день даёт 0.00 без запроса к ИИ.',
    access: 'Организатор',
    status: 200,
    responseSchema: 'DayCostEstimateResponse',
    response: {
      data: {
        id: '10000000-0000-4000-8000-000000000001',
        tripId: '20000000-0000-4000-8000-000000000001',
        date: '2027-05-01',
        inputHash: 'example-input-hash',
        calculationVersion: 'v1',
        providerModel: 'configured-model',
        currency: 'RUB',
        calculatedAt: '2027-01-01T10:00:00Z',
        costs: [
          {
            id: '10000000-0000-4000-8000-000000000001',
            dayCostEstimateId: '10000000-0000-4000-8000-000000000001',
            eventId: '40000000-0000-4000-8000-000000000001',
            amount: '1250.00',
          },
        ],
        total: '1250.00',
        isCurrent: true,
      },
    },
  },
  {
    id: 'uploadPhoto',
    group: '/media',
    method: 'POST',
    path: '/media',
    summary: 'Загрузить одну фотографию',
    description:
      'Загрузка одной фотографии: multipart/form-data с полем file. При успешном выполнении — HTTP 201 и строка photo для сохранения в поездке, месте или событии. Таблица медиа не используется; ID, размер, MIME-тип и разрешение в ответе не возвращаются. Поддерживаются JPEG, PNG и WebP до 10 МБ; тип проверяется по содержимому. Фотографии доступны по публичному URL /photos/…; требуется сессия и CSRF-токен для загрузки.',
    access: 'Авторизованный пользователь',
    status: 201,
    requestContentType: 'multipart/form-data',
    requestSchema: 'PhotoUpload',
    responseSchema: 'PhotoUploadResponse',
    request: { file: '<binary image>' },
    response: { data: { photo: '/photos/museum.jpg' } },
  },
]

export const tables: OrmTable[] = [
  {
    name: 'users',
    model: 'UsersEntity',
    description: 'Пользователи и цвет аватара',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'name',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название или имя',
      },
      {
        name: 'email',
        type: 'character varying(254)',
        constraint: 'NOT NULL',
        description: 'Нормализованная почта',
      },
      {
        name: 'password_hash',
        type: 'text',
        constraint: 'NOT NULL',
        description: 'Хеш пароля; select:false, в API не выдаётся',
      },
      {
        name: 'hidden_category_ids',
        type: 'uuid[]',
        constraint: "NOT NULL DEFAULT '{}'",
        description: 'Базовые категории, скрытые этим пользователем',
      },
      {
        name: 'avatar_color',
        type: 'character varying(7)',
        constraint: "NOT NULL DEFAULT '#376B59'",
        description: 'Цвет аватара в формате #RRGGBB, общий для всех поездок',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "users_avatar_color_format" CHECK ("avatar_color" ~ \'^#[0-9A-Fa-f]{6}$\')',
      'CONSTRAINT "users_email_normalized" CHECK ("email" = lower(btrim("email")))',
    ],
    indexes: ['CREATE UNIQUE INDEX users_email_unique ON users (email);'],
    rules: [
      'Перед сохранением Entity нормализует email через trim().toLowerCase(). CHECK запрещает ненормализованную почту; UNIQUE исключает дубликаты.',
    ],
    source: 'api/src/users/entities/users.entity.ts',
  },
  {
    name: 'sessions',
    model: 'SessionsEntity',
    description: 'Серверные сессии',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'user_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Пользователь',
      },
      {
        name: 'token_hash',
        type: 'character varying(64)',
        constraint: 'NOT NULL',
        description: 'Хеш секретного токена; не выдаётся клиенту',
      },
      {
        name: 'expires_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        constraint: 'NOT NULL',
        description: 'Срок действия',
      },
      {
        name: 'revoked_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        constraint: '',
        description: 'Дата отзыва; NULL для неотозванной записи',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "UQ_abaa9e068cdd390bc5210f79884" UNIQUE (token_hash)',
      'FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE',
    ],
    indexes: ['CREATE INDEX sessions_user_idx ON sessions (user_id);'],
    rules: ['Токен хранится только в виде хеша; проверка срока и отзыва выполняется сервисом.'],
    source: 'api/src/sessions/entities/session.entity.ts',
  },
  {
    name: 'categories',
    model: 'CategoriesEntity',
    description: 'Системные и пользовательские категории мест и расходов',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'owner_id',
        type: 'uuid',
        constraint: '',
        description: 'Владелец; NULL для системных категорий',
      },
      {
        name: 'domain',
        type: 'character varying(16)',
        constraint: 'NOT NULL',
        description: 'places или expenses',
      },
      {
        name: 'name',
        type: 'character varying(80)',
        constraint: 'NOT NULL',
        description: 'Название или имя',
      },
      {
        name: 'normalized_name',
        type: 'text',
        constraint: 'NOT NULL GENERATED ALWAYS AS (lower(btrim("name"))) STORED',
        description: 'Генерируемое lower(btrim(name)); select:false',
      },
      {
        name: 'is_active',
        type: 'boolean',
        constraint: 'NOT NULL DEFAULT true',
        description: 'Доступность категории для выбора',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "categories_id_domain_unique" UNIQUE (id, domain)',
      'CONSTRAINT "categories_name_not_empty" CHECK (length(btrim("name")) > 0)',
      'CONSTRAINT "categories_domain" CHECK ("domain" IN (\'places\', \'expenses\'))',
      'FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT',
    ],
    indexes: [
      'CREATE UNIQUE INDEX categories_owner_unique ON categories (owner_id, domain, normalized_name) WHERE "owner_id" IS NOT NULL;',
      'CREATE UNIQUE INDEX categories_system_unique ON categories (domain, normalized_name) WHERE "owner_id" IS NULL;',
    ],
    rules: [
      'Уникальность без учёта регистра и краевых пробелов отдельно для системных категорий и каждого владельца.',
      'normalized_name — техническая колонка, клиент её не передаёт.',
    ],
    source: 'api/src/categories/entities/category.entity.ts',
  },
  {
    name: 'trips',
    model: 'TripsEntity',
    description: 'Поездки с сохраняемым признаком архива',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'created_by_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Создатель',
      },
      {
        name: 'name',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название или имя',
      },
      {
        name: 'country',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Страна или регион',
      },
      {
        name: 'start_date',
        type: 'date',
        constraint: 'NOT NULL',
        description: 'Календарная дата начала',
      },
      {
        name: 'end_date',
        type: 'date',
        constraint: 'NOT NULL',
        description: 'Календарная дата окончания',
      },
      {
        name: 'archived',
        type: 'boolean',
        constraint: 'NOT NULL DEFAULT false',
        description: 'Архивирование и восстановление организатором, независимо от дат',
      },
      {
        name: 'notes',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Заметки поездки',
      },
      {
        name: 'photo',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "trips_date_range" CHECK ("end_date" >= "start_date")',
      'FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE RESTRICT',
    ],
    indexes: [],
    rules: [
      'archived хранится на сервере и изменяется организатором через PATCH /trips/:id. Даты поездки не меняют архив автоматически. status и timeZone не хранятся.',
      'У поездки одна фотография в photo.',
    ],
    source: 'api/src/trips/entities/trips.entity.ts',
  },
  {
    name: 'trip_members',
    model: 'TripMembersEntity',
    description: 'Участники поездок и роли',
    fields: [
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'user_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Пользователь',
      },
      {
        name: 'role',
        type: 'character varying(16)',
        constraint: 'NOT NULL',
        description: 'organizer или viewer',
      },
    ],
    constraints: [
      'PRIMARY KEY (trip_id, user_id)',
      'CONSTRAINT "trip_members_role" CHECK ("role" IN (\'organizer\', \'viewer\'))',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
      'FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE',
    ],
    indexes: ['CREATE INDEX trip_members_user_idx ON trip_members (user_id, trip_id);'],
    rules: [
      'Имя, email и avatarColor читаются из users.',
      'Создание членства организатора и запрет удаления последнего организатора требуют сервисной логики.',
    ],
    source: 'api/src/trips/entities/trip-member.entity.ts',
  },
  {
    name: 'places',
    model: 'PlacesEntity',
    description: 'Личная библиотека мест',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'owner_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Владелец; NULL для системных категорий',
      },
      {
        name: 'name',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название или имя',
      },
      {
        name: 'category_id',
        type: 'uuid',
        constraint: '',
        description: 'Категория соответствующего домена',
      },
      {
        name: 'category_domain',
        type: 'character varying(16)',
        constraint: "NOT NULL DEFAULT 'places'",
        description:
          'Внутренний фиксированный домен категории; select:false, проверяется составным FK',
      },
      {
        name: 'address',
        type: 'character varying(500)',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Адрес',
      },
      {
        name: 'latitude',
        type: 'numeric(9,6)',
        constraint: '',
        description: 'Широта; numeric читается строкой',
      },
      {
        name: 'longitude',
        type: 'numeric(10,6)',
        constraint: '',
        description: 'Долгота; numeric читается строкой',
      },
      {
        name: 'description',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Описание',
      },
      {
        name: 'photo',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "places_coordinates_pair" CHECK (("latitude" IS NULL) = ("longitude" IS NULL))',
      'CONSTRAINT "places_longitude_range" CHECK ("longitude" BETWEEN -180 AND 180)',
      'CONSTRAINT "places_latitude_range" CHECK ("latitude" BETWEEN -90 AND 90)',
      'CONSTRAINT "places_category_domain" CHECK ("category_domain" = \'places\')',
      'FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE',
      'FOREIGN KEY (category_id, category_domain) REFERENCES categories(id, domain) ON DELETE RESTRICT',
    ],
    indexes: ['CREATE INDEX places_owner_category_idx ON places (owner_id, category_id);'],
    rules: [
      'Координаты либо обе NULL, либо обе заполнены.',
      'Категория проверяется составным внешним ключом (category_id, category_domain). Физическое удаление используемой категории запрещено.',
    ],
    source: 'api/src/places/entities/place.entity.ts',
  },
  {
    name: 'plan_events',
    model: 'PlanEventsEntity',
    description: 'События с календарными датами и временем без часового пояса',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'place_id',
        type: 'uuid',
        constraint: '',
        description: 'Связанное место',
      },
      {
        name: 'place_label_snapshot',
        type: 'character varying(500)',
        constraint: '',
        description: 'Текстовая подпись места, сохраняемая независимо от связи',
      },
      {
        name: 'title',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название записи',
      },
      {
        name: 'start_date',
        type: 'date',
        constraint: 'NOT NULL',
        description: 'Календарная дата начала',
      },
      {
        name: 'start_time',
        type: 'TIME',
        constraint: 'NOT NULL',
        description: 'Время начала без часового пояса',
      },
      {
        name: 'end_date',
        type: 'date',
        constraint: 'NOT NULL',
        description: 'Календарная дата окончания',
      },
      {
        name: 'end_time',
        type: 'TIME',
        constraint: 'NOT NULL',
        description: 'Время окончания без часового пояса',
      },
      {
        name: 'description',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Описание',
      },
      {
        name: 'photo',
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "plan_events_time_range" CHECK (("end_date" + "end_time") > ("start_date" + "start_time"))',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
      'FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE SET NULL',
    ],
    indexes: [
      'CREATE INDEX plan_events_place_idx ON plan_events (place_id);',
      'CREATE INDEX plan_events_trip_time_idx ON plan_events (trip_id, start_date, start_time, id);',
    ],
    rules: [
      'Дата и время не преобразуются по часовому поясу устройства. Окончание строго позже начала.',
      'Удаление места обнуляет place_id, но сохраняет событие и его собственное photo.',
      'Сервис проверяет диапазон поездки и права организатора. При выборе placeId проверяется доступ к месту: собственное место либо уже используемое событием этой поездки.',
    ],
    source: 'api/src/trips/entities/plan-event.entity.ts',
  },
  {
    name: 'checklists',
    model: 'ChecklistEntity',
    description: 'Личные чек-листы и списки поездок',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'owner_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Владелец; NULL для системных категорий',
      },
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: '',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'title',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название записи',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
    ],
    indexes: [
      'CREATE INDEX checklists_trip_idx ON checklists (trip_id);',
      'CREATE INDEX checklists_owner_trip_idx ON checklists (owner_id, trip_id);',
    ],
    rules: [
      'trip_id = NULL — личный список.',
      'Текущая Entity удаляет списки поездки каскадно при удалении поездки; личные списки остаются.',
    ],
    source: 'api/src/checklists/entities/checklist.entity.ts',
  },
  {
    name: 'checklist_items',
    model: 'ChecklistItemsEntity',
    description: 'Пункты чек-листов с порядком и отметками',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'checklist_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Родительский чек-лист',
      },
      {
        name: 'title',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название записи',
      },
      {
        name: 'checked',
        type: 'boolean',
        constraint: 'NOT NULL DEFAULT false',
        description: 'Отметка выполнения',
      },
      {
        name: 'position',
        type: 'integer',
        constraint: 'NOT NULL',
        description: 'Порядок пункта, начиная с нуля',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "checklist_items_position_unique" UNIQUE (checklist_id, position) DEFERRABLE INITIALLY DEFERRED',
      'CONSTRAINT "checklist_items_position_nonnegative" CHECK ("position" >= 0)',
      'FOREIGN KEY (checklist_id) REFERENCES checklists(id) ON DELETE CASCADE',
    ],
    indexes: [],
    rules: ['Уникальность позиции отложена до конца транзакции для перестановки.'],
    source: 'api/src/checklists/entities/checklist-item.entity.ts',
  },
  {
    name: 'expenses',
    model: 'ExpensesEntity',
    description: 'Расходы поездки в рублях, включая оценки из анализа',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'source_event_id',
        type: 'uuid',
        constraint: 'NULL; UNIQUE (trip_id, source_event_id)',
        description:
          'Событие, из анализа которого перенесён расход; удаление события сохраняет расход.',
      },
      {
        name: 'category_id',
        type: 'uuid',
        constraint: '',
        description: 'Категория соответствующего домена',
      },
      {
        name: 'category_domain',
        type: 'character varying(16)',
        constraint: "NOT NULL DEFAULT 'expenses'",
        description:
          'Внутренний фиксированный домен категории; select:false, проверяется составным FK',
      },
      {
        name: 'title',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Название записи',
      },
      {
        name: 'amount',
        type: 'numeric(14,2)',
        constraint: 'NOT NULL',
        description: 'Точная десятичная сумма; в API строка',
      },
      {
        name: 'currency',
        type: 'character(3)',
        constraint: "NOT NULL DEFAULT 'RUB'",
        description: 'Только RUB',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "expenses_rub" CHECK ("currency" = \'RUB\')',
      'CONSTRAINT "expenses_positive_amount" CHECK ("amount" > 0)',
      'CONSTRAINT "expenses_category_domain" CHECK ("category_domain" = \'expenses\')',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
      'FOREIGN KEY (source_event_id) REFERENCES plan_events(id) ON DELETE SET NULL',
      'FOREIGN KEY (category_id, category_domain) REFERENCES categories(id, domain) ON DELETE RESTRICT',
    ],
    indexes: [
      'CREATE INDEX expenses_trip_category_idx ON expenses (trip_id, category_id);',
      'CREATE UNIQUE INDEX expenses_trip_source_event_unique ON expenses (trip_id, source_event_id);',
    ],
    rules: [
      'Категория только expenses, обеспечивается составным FK.',
      'amount читается строкой; перенос анализа выполняется по кнопке организатора одной транзакцией.',
      'Повторный перенос пропускает ранее созданные расходы и сохраняет ручные изменения.',
    ],
    source: 'api/src/trips/entities/expense.entity.ts',
  },
  {
    name: 'invitations',
    model: 'InvitationsEntity',
    description: 'Приглашения на просмотр',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'created_by_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Создатель',
      },
      {
        name: 'token_hash',
        type: 'character varying(64)',
        constraint: 'NOT NULL',
        description: 'Хеш секретного токена; не выдаётся клиенту',
      },
      {
        name: 'expires_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        constraint: 'NOT NULL',
        description: 'Срок действия',
      },
      {
        name: 'revoked_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        constraint: '',
        description: 'Дата отзыва; NULL для неотозванной записи',
      },
      {
        name: 'max_uses',
        type: 'integer',
        constraint: 'NOT NULL',
        description: 'Максимум использований приглашения',
      },
      {
        name: 'use_count',
        type: 'integer',
        constraint: "NOT NULL DEFAULT '0'",
        description: 'Число использований',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "UQ_872ac94a64b3d44fc4b554780cd" UNIQUE (token_hash)',
      'CONSTRAINT "invitations_use_count" CHECK ("use_count" >= 0 AND "use_count" <= "max_uses")',
      'CONSTRAINT "invitations_max_uses" CHECK ("max_uses" > 0)',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
      'FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE RESTRICT',
    ],
    indexes: ['CREATE INDEX invitations_trip_idx ON invitations (trip_id);'],
    rules: [
      'Проверка лимита, добавление участника viewer и увеличение use_count должны выполняться атомарно.',
      'Срок, отзыв и права проверяются сервисом.',
    ],
    source: 'api/src/users/entities/invitation.entity.ts',
  },
  {
    name: 'day_cost_estimates',
    model: 'DayCostEstimatesEntity',
    description: 'Последний сохранённый расчёт стоимости дня',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'trip_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Поездка; NULL допустим только у личного чек-листа',
      },
      {
        name: 'date',
        type: 'date',
        constraint: 'NOT NULL',
        description: 'Календарный день поездки',
      },
      {
        name: 'input_hash',
        type: 'character varying(64)',
        constraint: 'NOT NULL',
        description: 'Отпечаток входных данных расчёта; фото не учитываются',
      },
      {
        name: 'calculation_version',
        type: 'character varying(64)',
        constraint: 'NOT NULL',
        description: 'Версия расчёта',
      },
      {
        name: 'provider_model',
        type: 'character varying(160)',
        constraint: 'NOT NULL',
        description: 'Модель ИИ',
      },
      {
        name: 'currency',
        type: 'character(3)',
        constraint: "NOT NULL DEFAULT 'RUB'",
        description: 'Только RUB',
      },
      {
        name: 'calculated_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        constraint: 'NOT NULL',
        description: 'Время завершения расчёта, задаётся при вставке и пересчёте',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "day_cost_estimates_trip_date_unique" UNIQUE (trip_id, date)',
      'CONSTRAINT "day_cost_estimates_rub" CHECK ("currency" = \'RUB\')',
      'FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE',
    ],
    indexes: [],
    rules: [
      'Один результат на (trip_id, date). Устаревание определяется сравнением input_hash.',
      'calculated_at задаёт сервис при каждом успешном расчёте; суммарная стоимость вычисляется по event_cost_estimates.',
    ],
    source: 'api/src/trips/entities/day-cost-estimate.entity.ts',
  },
  {
    name: 'event_cost_estimates',
    model: 'EventCostEstimatesEntity',
    description: 'Стоимость событий из расчёта ИИ',
    fields: [
      {
        name: 'id',
        type: 'uuid',
        constraint: 'NOT NULL DEFAULT uuid_generate_v4()',
        description: 'UUID, генерируется PostgreSQL',
      },
      {
        name: 'day_cost_estimate_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Расчёт дня',
      },
      {
        name: 'event_id',
        type: 'uuid',
        constraint: 'NOT NULL',
        description: 'Событие плана',
      },
      {
        name: 'amount',
        type: 'numeric(14,2)',
        constraint: 'NOT NULL',
        description: 'Точная десятичная сумма; в API строка',
      },
    ],
    constraints: [
      'PRIMARY KEY (id)',
      'CONSTRAINT "event_cost_estimates_event_unique" UNIQUE (day_cost_estimate_id, event_id)',
      'CONSTRAINT "event_cost_estimates_nonnegative" CHECK ("amount" >= 0)',
      'FOREIGN KEY (day_cost_estimate_id) REFERENCES day_cost_estimates(id) ON DELETE CASCADE',
      'FOREIGN KEY (event_id) REFERENCES plan_events(id) ON DELETE CASCADE',
    ],
    indexes: ['CREATE INDEX event_cost_estimates_event_idx ON event_cost_estimates (event_id);'],
    rules: [
      'Одна сумма на событие в пределах расчёта. Ноль допустим.',
      'Соответствие события поездке и дню расчёта проверяется сервисом.',
    ],
    source: 'api/src/trips/entities/event-cost-estimate.entity.ts',
  },
]

export const dtoSchemas: Record<string, Record<string, unknown>> = {
  DeleteAccount: {
    type: 'object',
    required: ['currentPassword'],
    additionalProperties: false,
    properties: {
      currentPassword: { type: 'string', minLength: 8, maxLength: 128 },
    },
  },
  PhotoUpload: {
    type: 'object',
    properties: { file: { type: 'string', format: 'binary' } },
    required: ['file'],
    additionalProperties: false,
  },
  PhotoUploadResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        properties: { photo: { type: 'string', minLength: 1 } },
        required: ['photo'],
        additionalProperties: false,
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  User: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      email: {
        type: 'string',
        format: 'email',
        maxLength: 254,
      },
      avatarColor: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        default: '#376B59',
      },
    },
    required: ['id', 'name', 'email', 'avatarColor'],
    additionalProperties: false,
  },
  RegistrationRequest: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      email: {
        type: 'string',
        format: 'email',
        maxLength: 254,
      },
      password: {
        type: 'string',
        minLength: 8,
        maxLength: 128,
        writeOnly: true,
      },
      accepted: {
        const: true,
      },
    },
    required: ['name', 'email', 'password', 'accepted'],
    additionalProperties: false,
  },
  LoginRequest: {
    type: 'object',
    properties: {
      email: {
        type: 'string',
        format: 'email',
        maxLength: 254,
      },
      password: {
        type: 'string',
        minLength: 8,
        maxLength: 128,
        writeOnly: true,
      },
    },
    required: ['email', 'password'],
    additionalProperties: false,
  },
  ProfilePatch: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      email: {
        type: 'string',
        format: 'email',
        maxLength: 254,
      },
      avatarColor: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        default: '#376B59',
      },
    },
    required: [],
    additionalProperties: false,
  },
  PasswordPatch: {
    type: 'object',
    properties: {
      currentPassword: {
        type: 'string',
        minLength: 8,
        maxLength: 128,
        writeOnly: true,
      },
      newPassword: {
        type: 'string',
        minLength: 8,
        maxLength: 128,
        writeOnly: true,
      },
    },
    required: ['currentPassword', 'newPassword'],
    additionalProperties: false,
  },
  TripCreate: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      country: {
        type: 'string',
        maxLength: 160,
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      notes: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: ['name', 'country', 'startDate', 'endDate'],
    additionalProperties: false,
  },
  TripPatch: {
    type: 'object',
    properties: {
      archived: { type: 'boolean', description: 'Сохранённое состояние архива поездки.' },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      country: {
        type: 'string',
        maxLength: 160,
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      notes: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: [],
    additionalProperties: false,
  },
  Trip: {
    type: 'object',
    properties: {
      archived: { type: 'boolean', description: 'Сохранённое состояние архива поездки.' },
      id: {
        type: 'string',
        format: 'uuid',
      },
      createdById: {
        type: 'string',
        format: 'uuid',
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      country: {
        type: 'string',
        maxLength: 160,
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      notes: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
      role: {
        type: 'string',
        enum: ['organizer', 'viewer'],
        description: 'Вычисляется по членству текущего пользователя.',
      },
    },
    required: [
      'id',
      'createdById',
      'name',
      'country',
      'startDate',
      'endDate',
      'notes',
      'photo',
      'archived',
      'role',
    ],
    additionalProperties: false,
  },
  PlaceCreate: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      address: {
        type: 'string',
        maxLength: 500,
      },
      latitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      longitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: ['name'],
    additionalProperties: false,
  },
  PlacePatch: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      address: {
        type: 'string',
        maxLength: 500,
      },
      latitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      longitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: [],
    additionalProperties: false,
  },
  Place: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      ownerId: {
        type: 'string',
        format: 'uuid',
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      address: {
        type: 'string',
        maxLength: 500,
      },
      latitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      longitude: {
        anyOf: [
          {
            type: 'string',
            pattern: '^-?[0-9]+(\\.[0-9]{1,6})?$',
            description: 'PostgreSQL numeric передаётся строкой; координаты задаются парой.',
          },
          {
            type: 'null',
          },
        ],
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: [
      'id',
      'ownerId',
      'name',
      'categoryId',
      'address',
      'latitude',
      'longitude',
      'description',
      'photo',
    ],
    additionalProperties: false,
  },
  EventCreate: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      placeId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      placeLabelSnapshot: {
        anyOf: [
          {
            type: 'string',
            maxLength: 500,
          },
          {
            type: 'null',
          },
        ],
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      startTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      endTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: ['title', 'startDate', 'startTime', 'endDate', 'endTime'],
    additionalProperties: false,
  },
  EventPatch: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      placeId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      placeLabelSnapshot: {
        anyOf: [
          {
            type: 'string',
            maxLength: 500,
          },
          {
            type: 'null',
          },
        ],
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      startTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      endTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: [],
    additionalProperties: false,
  },
  Event: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      tripId: {
        type: 'string',
        format: 'uuid',
      },
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      placeId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      placeLabelSnapshot: {
        anyOf: [
          {
            type: 'string',
            maxLength: 500,
          },
          {
            type: 'null',
          },
        ],
      },
      startDate: {
        type: 'string',
        format: 'date',
      },
      startTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      endDate: {
        type: 'string',
        format: 'date',
      },
      endTime: {
        type: 'string',
        pattern: '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\\.[0-9]{1,6})?)?$',
        description: 'Локальное время без часового пояса.',
      },
      description: {
        type: 'string',
      },
      photo: {
        type: 'string',
        default: '',
        description: 'Одна фотография: URL или путь; пустая строка — без фотографии.',
      },
    },
    required: [
      'id',
      'tripId',
      'title',
      'placeId',
      'placeLabelSnapshot',
      'startDate',
      'startTime',
      'endDate',
      'endTime',
      'description',
      'photo',
    ],
    additionalProperties: false,
  },
  EventReorder: {
    type: 'object',
    properties: {
      eventIds: {
        type: 'array',
        items: {
          type: 'string',
          format: 'uuid',
        },
        minItems: 2,
        uniqueItems: true,
      },
    },
    required: ['eventIds'],
    additionalProperties: false,
  },
  ChecklistCreate: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      tripId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
    },
    required: ['title'],
    additionalProperties: false,
  },
  ChecklistPatch: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
    },
    required: ['title'],
    additionalProperties: false,
  },
  ChecklistItemCreate: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
    },
    required: ['title'],
    additionalProperties: false,
  },
  ChecklistItemPatch: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      checked: {
        type: 'boolean',
      },
    },
    required: [],
    additionalProperties: false,
  },
  ChecklistItem: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      checklistId: {
        type: 'string',
        format: 'uuid',
      },
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      checked: {
        type: 'boolean',
      },
      position: {
        type: 'integer',
        minimum: 0,
      },
    },
    required: ['id', 'checklistId', 'title', 'checked', 'position'],
    additionalProperties: false,
  },
  Checklist: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      ownerId: {
        type: 'string',
        format: 'uuid',
      },
      tripId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      items: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/ChecklistItem',
        },
      },
    },
    required: ['id', 'ownerId', 'tripId', 'title', 'items'],
    additionalProperties: false,
  },
  ChecklistCopy: {
    type: 'object',
    properties: {
      tripId: {
        type: 'string',
        format: 'uuid',
      },
    },
    required: ['tripId'],
    additionalProperties: false,
  },
  ItemReorder: {
    type: 'object',
    properties: {
      itemIds: {
        type: 'array',
        items: {
          type: 'string',
          format: 'uuid',
        },
        uniqueItems: true,
      },
    },
    required: ['itemIds'],
    additionalProperties: false,
  },
  ExpenseCreate: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      amount: {
        type: 'string',
        pattern: '^(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(\\.[0-9]{1,2})?$',
        description: 'Положительная сумма; ноль отклоняется сервисом и CHECK в БД.',
      },
      currency: {
        const: 'RUB',
      },
    },
    required: ['title', 'amount'],
    additionalProperties: false,
  },
  ExpensePatch: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      amount: {
        type: 'string',
        pattern: '^(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(\\.[0-9]{1,2})?$',
        description: 'Положительная сумма; ноль отклоняется сервисом и CHECK в БД.',
      },
      currency: {
        const: 'RUB',
      },
    },
    required: [],
    additionalProperties: false,
  },
  Expense: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      tripId: {
        type: 'string',
        format: 'uuid',
      },
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      categoryId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      amount: {
        type: 'string',
        pattern: '^(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(\\.[0-9]{1,2})?$',
        description: 'Положительная сумма; ноль отклоняется сервисом и CHECK в БД.',
      },
      currency: {
        const: 'RUB',
      },
    },
    required: ['id', 'tripId', 'title', 'categoryId', 'amount', 'currency'],
    additionalProperties: false,
  },
  ExpenseSummary: {
    type: 'object',
    properties: {
      total: {
        type: 'string',
      },
      count: {
        type: 'integer',
      },
      currency: {
        type: 'string',
      },
      byCategory: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            categoryId: {
              anyOf: [
                {
                  type: 'string',
                  format: 'uuid',
                },
                {
                  type: 'null',
                },
              ],
            },
            name: {
              type: 'string',
            },
            total: {
              type: 'string',
            },
          },
          required: ['categoryId', 'name', 'total'],
          additionalProperties: false,
        },
      },
    },
    required: ['total', 'count', 'currency', 'byCategory'],
    additionalProperties: false,
  },
  CategoryCreate: {
    type: 'object',
    properties: {
      domain: {
        type: 'string',
        enum: ['places', 'expenses'],
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 80,
      },
    },
    required: ['domain', 'name'],
    additionalProperties: false,
  },
  Category: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      ownerId: {
        anyOf: [
          {
            type: 'string',
            format: 'uuid',
          },
          {
            type: 'null',
          },
        ],
      },
      domain: {
        type: 'string',
        enum: ['places', 'expenses'],
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 80,
      },
      isActive: {
        type: 'boolean',
      },
    },
    required: ['id', 'ownerId', 'domain', 'name', 'isActive'],
    additionalProperties: false,
  },
  Member: {
    type: 'object',
    properties: {
      tripId: {
        type: 'string',
        format: 'uuid',
      },
      userId: {
        type: 'string',
        format: 'uuid',
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
      },
      email: {
        type: 'string',
        format: 'email',
      },
      avatarColor: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        default: '#376B59',
      },
      role: {
        type: 'string',
        enum: ['organizer', 'viewer'],
      },
    },
    required: ['tripId', 'userId', 'name', 'email', 'avatarColor', 'role'],
    additionalProperties: false,
  },
  InvitationCreate: {
    type: 'object',
    properties: {
      expiresAt: {
        type: 'string',
        format: 'date-time',
      },
      maxUses: {
        type: 'integer',
        minimum: 1,
        maximum: 100,
      },
    },
    required: ['expiresAt', 'maxUses'],
    additionalProperties: false,
  },
  Invitation: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      tripId: {
        type: 'string',
        format: 'uuid',
      },
      createdById: {
        type: 'string',
        format: 'uuid',
      },
      role: {
        const: 'viewer',
      },
      url: {
        type: 'string',
      },
      expiresAt: {
        type: 'string',
        format: 'date-time',
      },
      revokedAt: {
        anyOf: [
          {
            type: 'string',
            format: 'date-time',
          },
          {
            type: 'null',
          },
        ],
      },
      maxUses: {
        type: 'integer',
        minimum: 1,
      },
      useCount: {
        type: 'integer',
        minimum: 0,
      },
    },
    required: [
      'id',
      'tripId',
      'createdById',
      'role',
      'url',
      'expiresAt',
      'revokedAt',
      'maxUses',
      'useCount',
    ],
    additionalProperties: false,
  },
  InvitationPreview: {
    type: 'object',
    properties: {
      trip: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: 160,
          },
          country: {
            type: 'string',
            maxLength: 160,
          },
          startDate: {
            type: 'string',
            format: 'date',
          },
          endDate: {
            type: 'string',
            format: 'date',
          },
        },
        required: ['name', 'country', 'startDate', 'endDate'],
        additionalProperties: false,
      },
      role: {
        const: 'viewer',
      },
      expiresAt: {
        type: 'string',
        format: 'date-time',
      },
    },
    required: ['trip', 'role', 'expiresAt'],
    additionalProperties: false,
  },
  Csrf: {
    type: 'object',
    properties: {
      token: {
        type: 'string',
      },
    },
    required: ['token'],
    additionalProperties: false,
  },
  ApiError: {
    type: 'object',
    properties: {
      error: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
          },
          message: {
            type: 'string',
          },
          fields: {
            type: 'object',
            additionalProperties: {
              type: 'string',
            },
          },
          requestId: {
            type: 'string',
          },
        },
        required: ['code', 'message', 'requestId'],
        additionalProperties: false,
      },
    },
    required: ['error'],
    additionalProperties: false,
  },
  UserResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/User',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  TripResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Trip',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  TripList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Trip',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  PlaceResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Place',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  PlaceList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Place',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  EventResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Event',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  EventList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Event',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  ChecklistResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Checklist',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  ChecklistList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Checklist',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  ChecklistItemResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/ChecklistItem',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  ExpenseResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Expense',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  ExpenseList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Expense',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  ExpenseSummaryResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/ExpenseSummary',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  CategoryResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Category',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  CategoryList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Category',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  MemberResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Member',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  MemberList: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/Member',
        },
      },
      meta: {
        type: 'object',
        properties: {
          nextCursor: {
            anyOf: [
              {
                type: 'string',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        required: ['nextCursor'],
        additionalProperties: false,
      },
    },
    required: ['data', 'meta'],
    additionalProperties: false,
  },
  InvitationResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Invitation',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  InvitationPreviewResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/InvitationPreview',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  CsrfResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/Csrf',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
  EventCostEstimate: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      dayCostEstimateId: {
        type: 'string',
        format: 'uuid',
      },
      eventId: {
        type: 'string',
        format: 'uuid',
      },
      amount: {
        type: 'string',
        pattern: '^(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(\\.[0-9]{1,2})?$',
        description: 'Точное десятичное значение в рублях.',
      },
    },
    required: ['id', 'dayCostEstimateId', 'eventId', 'amount'],
    additionalProperties: false,
  },
  DayCostEstimate: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        format: 'uuid',
      },
      tripId: {
        type: 'string',
        format: 'uuid',
      },
      date: {
        type: 'string',
        format: 'date',
      },
      inputHash: {
        type: 'string',
        maxLength: 64,
      },
      calculationVersion: {
        type: 'string',
        maxLength: 64,
      },
      providerModel: {
        type: 'string',
        maxLength: 160,
      },
      currency: {
        const: 'RUB',
      },
      calculatedAt: {
        type: 'string',
        format: 'date-time',
      },
      costs: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/EventCostEstimate',
        },
      },
      total: {
        type: 'string',
        pattern: '^(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(\\.[0-9]{1,2})?$',
        description: 'Точное десятичное значение в рублях.',
      },
      isCurrent: {
        type: 'boolean',
        description: 'Вычисляется по inputHash; устаревшие суммы не включаются в итог.',
      },
    },
    required: [
      'id',
      'tripId',
      'date',
      'inputHash',
      'calculationVersion',
      'providerModel',
      'currency',
      'calculatedAt',
      'costs',
      'total',
      'isCurrent',
    ],
    additionalProperties: false,
  },
  DayCostEstimateResponse: {
    type: 'object',
    properties: {
      data: {
        $ref: '#/components/schemas/DayCostEstimate',
      },
    },
    required: ['data'],
    additionalProperties: false,
  },
}

export const relationships = [
  [
    'users → trip_members → trips',
    'N:M',
    'Роль относится к поездке; цвет аватара хранится только в users.',
  ],
  ['trips → plan_events', '1:N', 'События удаляются вместе с поездкой.'],
  [
    'places → plan_events',
    '1:N, необязательно',
    'При удалении места place_id становится NULL; событие сохраняется.',
  ],
  [
    'users → checklists → checklist_items',
    '1:N → 1:N',
    'trip_id=NULL — личный список; списки поездки удаляются вместе с поездкой.',
  ],
  [
    'categories → places / expenses',
    '1:N',
    'Составной FK проверяет домен; RESTRICT защищает используемые категории.',
  ],
  ['trips → expenses / invitations', '1:N', 'Расходы и приглашения удаляются вместе с поездкой.'],
  [
    'trips → day_cost_estimates → event_cost_estimates',
    '1:N → 1:N',
    'Один расчёт на день, одна сумма на событие в расчёте.',
  ],
]

export const sourceMap = [
  [
    'Аккаунт',
    'api/src/users/entities/users.entity.ts',
    'users; имя, почта, хеш пароля и avatar_color',
  ],
  ['Авторизация', 'api/src/sessions/entities/session.entity.ts', 'sessions; срок действия и отзыв'],
  [
    'Поездки',
    'api/src/trips/entities/trips.entity.ts',
    'trips; календарные даты и photo; состояние вычисляет клиент',
  ],
  ['Участники', 'api/src/trips/entities/trip-member.entity.ts', 'trip_members; organizer/viewer'],
  [
    'Места',
    'api/src/places/entities/',
    'Личная библиотека places; события ссылаются через placeId; одна фотография на место',
  ],
  [
    'События',
    'api/src/trips/entities/plan-event.entity.ts',
    'plan_events; отдельные date/time без часового пояса',
  ],
  ['Чек-листы', 'api/src/checklists/entities/', 'checklists + checklist_items; порядок и отметки'],
  ['Расходы', 'api/src/trips/entities/expense.entity.ts', 'expenses; decimal-строки RUB'],
  [
    'Расчёты ИИ',
    'api/src/trips/entities/*cost-estimate.entity.ts',
    'day_cost_estimates + event_cost_estimates',
  ],
  [
    'Приглашения',
    'api/src/users/entities/invitation.entity.ts',
    'invitations; хеш токена, срок, отзыв и лимит',
  ],
]

export const permissions = [
  ['Поездки, события, расходы', 'Читать и изменять', 'Читать'],
  [
    'Места событий',
    'Выбирать свои места для событий; редактировать только свои',
    'Читать места событий поездки',
  ],
  ['Личная библиотека мест', 'Только владелец', 'Только владелец'],
  ['Личные чек-листы', 'Только владелец', 'Только владелец'],
  ['Копирование списка в поездку', 'Владелец списка + организатор', 'Недоступно в текущем UI'],
  ['Приглашения, удаление участников', 'Управлять; сохранять организатора', 'Недоступно'],
]

export const overviewNotes = [
  {
    title: 'Что уже реализовано',
    text: 'В api/ создан NestJS-сервер с TypeORM и 13 Entity PostgreSQL. Таблицы ниже соответствуют текущим моделям, включая ограничения и правила удаления. Веб-клиент загружает и сохраняет данные через REST API.',
  },
  {
    title: 'Готовность HTTP API',
    text: 'Маршруты /api/v1 ниже описывают целевой контракт для текущих моделей. Реализованы сессии, CSRF, профиль, все маршруты /trips и принятие приглашений. Доступны места, категории, чек-листы с пунктами и загрузка фотографий. Фактические пути контроллеров и статусы показаны отдельно во вкладке API. Наличие Entity не означает готовность API.',
  },
  {
    title: 'Даты и фотографии',
    text: 'Статус поездки зависит от локальной даты пользователя. Признак archived хранится на сервере. Время событий хранится без часового пояса. У поездки, места и события одно строковое поле photo. Отдельная таблица для фотографий и общие даты создания и изменения не используются.',
  },
  {
    title: 'Текущие интеграции',
    text: 'Отдельный действующий маршрут /api/ai/day-analysis обслуживает прежний формат ИИ и не сохраняет результаты в новые Entity. Новые маршруты стоимости ниже — проект. Карты и адреса используют Mapbox, погода — Open-Meteo напрямую из браузера.',
  },
]
