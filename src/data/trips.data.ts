import type { Trip, PlanEvent, Place, Checklist, Participant, Expense } from '@/types/trip.types'

export const initialTrips: Trip[] = []
export const initialEvents: PlanEvent[] = []
export const initialPlaces: Place[] = []

export const initialChecklists: Checklist[] = [
  {
    id: 'stock-preparation',
    tripId: '',
    title: 'Подготовка к поездке',
    items: [
      {
        id: 'stock-preparation-0',
        title: 'Проверить даты поездки и согласовать отпуск',
        checked: false,
      },
      { id: 'stock-preparation-1', title: 'Составить маршрут и оценить бюджет', checked: false },
      {
        id: 'stock-preparation-2',
        title: 'Купить билеты и проверить данные пассажиров',
        checked: false,
      },
      {
        id: 'stock-preparation-3',
        title: 'Забронировать жильё и уточнить время заселения',
        checked: false,
      },
      {
        id: 'stock-preparation-4',
        title: 'Спланировать дорогу до вокзала или аэропорта',
        checked: false,
      },
      {
        id: 'stock-preparation-5',
        title: 'Сохранить билеты и подтверждения бронирований офлайн',
        checked: false,
      },
      {
        id: 'stock-preparation-6',
        title: 'Скачать карту и сохранить нужные адреса',
        checked: false,
      },
      {
        id: 'stock-preparation-7',
        title: 'Проверить прогноз погоды и составить список вещей',
        checked: false,
      },
      {
        id: 'stock-preparation-8',
        title: 'Сохранить контакты жилья и экстренных служб',
        checked: false,
      },
      { id: 'stock-preparation-9', title: 'Поделиться маршрутом с близкими', checked: false },
    ],
  },
  {
    id: 'stock-packing',
    tripId: '',
    title: 'Вещи в дорогу',
    items: [
      { id: 'stock-packing-0', title: 'Паспорт и необходимые документы', checked: false },
      { id: 'stock-packing-1', title: 'Банковские карты и наличные', checked: false },
      { id: 'stock-packing-2', title: 'Телефон и зарядное устройство', checked: false },
      { id: 'stock-packing-3', title: 'Пауэрбанк и кабели', checked: false },
      { id: 'stock-packing-4', title: 'Одежда по погоде и сменное бельё', checked: false },
      { id: 'stock-packing-5', title: 'Удобная обувь и носки', checked: false },
      { id: 'stock-packing-6', title: 'Одежда для сна', checked: false },
      { id: 'stock-packing-7', title: 'Зубная щётка, паста и средства гигиены', checked: false },
      {
        id: 'stock-packing-8',
        title: 'Личные лекарства и рецепты при необходимости',
        checked: false,
      },
      { id: 'stock-packing-9', title: 'Очки или линзы и средства ухода', checked: false },
      { id: 'stock-packing-10', title: 'Дождевик или компактный зонт', checked: false },
      { id: 'stock-packing-11', title: 'Бутылка для воды и перекус', checked: false },
      { id: 'stock-packing-12', title: 'Небольшая сумка для прогулок', checked: false },
      { id: 'stock-packing-13', title: 'Пакет для грязной одежды', checked: false },
    ],
  },
  {
    id: 'stock-abroad',
    tripId: '',
    title: 'Поездка за границу',
    items: [
      { id: 'stock-abroad-0', title: 'Проверить срок действия загранпаспорта', checked: false },
      {
        id: 'stock-abroad-1',
        title: 'Уточнить требования к визе и документам для въезда и транзита',
        checked: false,
      },
      { id: 'stock-abroad-2', title: 'Оформить необходимые разрешения и визы', checked: false },
      {
        id: 'stock-abroad-3',
        title: 'Проверить требования к страховке и оформить подходящий полис',
        checked: false,
      },
      {
        id: 'stock-abroad-4',
        title: 'Сохранить копии документов отдельно от оригиналов',
        checked: false,
      },
      {
        id: 'stock-abroad-5',
        title: 'Проверить способы оплаты и подготовить местную валюту',
        checked: false,
      },
      { id: 'stock-abroad-6', title: 'Настроить роуминг, SIM-карту или eSIM', checked: false },
      { id: 'stock-abroad-7', title: 'Скачать офлайн-переводчик и карты', checked: false },
      { id: 'stock-abroad-8', title: 'Проверить тип розеток и взять переходник', checked: false },
      {
        id: 'stock-abroad-9',
        title: 'Уточнить правила ввоза лекарств и личных вещей',
        checked: false,
      },
      {
        id: 'stock-abroad-10',
        title: 'Сохранить контакты консульства и страховой компании',
        checked: false,
      },
      { id: 'stock-abroad-11', title: 'Проверить часовой пояс и время прибытия', checked: false },
    ],
  },
  {
    id: 'stock-flight',
    tripId: '',
    title: 'Перелёт и ручная кладь',
    items: [
      {
        id: 'stock-flight-0',
        title: 'Проверить аэропорт, терминал и время вылета',
        checked: false,
      },
      {
        id: 'stock-flight-1',
        title: 'Пройти регистрацию и сохранить посадочный талон',
        checked: false,
      },
      {
        id: 'stock-flight-2',
        title: 'Проверить размеры и вес ручной клади и багажа',
        checked: false,
      },
      {
        id: 'stock-flight-3',
        title: 'Проверить правила провоза жидкостей и запрещённых предметов',
        checked: false,
      },
      {
        id: 'stock-flight-4',
        title: 'Уточнить правила провоза аккумуляторов и электроники',
        checked: false,
      },
      {
        id: 'stock-flight-5',
        title: 'Положить документы, деньги и ценности в ручную кладь',
        checked: false,
      },
      {
        id: 'stock-flight-6',
        title: 'Взять необходимые лекарства и документы на них',
        checked: false,
      },
      { id: 'stock-flight-7', title: 'Зарядить телефон и взять кабель', checked: false },
      { id: 'stock-flight-8', title: 'Взять наушники, маску для сна и беруши', checked: false },
      { id: 'stock-flight-9', title: 'Взять тёплый слой одежды и сменные вещи', checked: false },
      { id: 'stock-flight-10', title: 'Прикрепить бирку с контактами к багажу', checked: false },
      { id: 'stock-flight-11', title: 'Рассчитать время прибытия в аэропорт', checked: false },
    ],
  },
  {
    id: 'stock-beach',
    tripId: '',
    title: 'Отдых на море',
    items: [
      { id: 'stock-beach-0', title: 'Купальник или плавки', checked: false },
      { id: 'stock-beach-1', title: 'Пляжное полотенце', checked: false },
      { id: 'stock-beach-2', title: 'Головной убор', checked: false },
      { id: 'stock-beach-3', title: 'Солнцезащитные очки', checked: false },
      { id: 'stock-beach-4', title: 'Солнцезащитное средство', checked: false },
      { id: 'stock-beach-5', title: 'Лёгкая одежда для защиты от солнца', checked: false },
      { id: 'stock-beach-6', title: 'Пляжная обувь', checked: false },
      { id: 'stock-beach-7', title: 'Пляжная сумка', checked: false },
      {
        id: 'stock-beach-8',
        title: 'Водонепроницаемый чехол для телефона и документов',
        checked: false,
      },
      { id: 'stock-beach-9', title: 'Бутылка для воды', checked: false },
      {
        id: 'stock-beach-10',
        title: 'Проверить условия купания и правила выбранного пляжа',
        checked: false,
      },
    ],
  },
  {
    id: 'stock-hiking',
    tripId: '',
    title: 'Поход с ночёвкой',
    items: [
      {
        id: 'stock-hiking-0',
        title: 'Изучить маршрут, прогноз и доступность источников воды',
        checked: false,
      },
      {
        id: 'stock-hiking-1',
        title: 'Сообщить близким маршрут и срок возвращения',
        checked: false,
      },
      {
        id: 'stock-hiking-2',
        title: 'Проверить необходимость регистрации маршрута и разрешений',
        checked: false,
      },
      {
        id: 'stock-hiking-3',
        title: 'Скачать карту и подготовить резервную навигацию',
        checked: false,
      },
      { id: 'stock-hiking-4', title: 'Рюкзак и защита вещей от дождя', checked: false },
      {
        id: 'stock-hiking-5',
        title: 'Разношенная походная обувь и запасные носки',
        checked: false,
      },
      { id: 'stock-hiking-6', title: 'Одежда слоями и защита от ветра и дождя', checked: false },
      { id: 'stock-hiking-7', title: 'Палатка, спальник и коврик по сезону', checked: false },
      { id: 'stock-hiking-8', title: 'Налобный фонарь и запас питания', checked: false },
      { id: 'stock-hiking-9', title: 'Запас воды и подходящий способ её очистки', checked: false },
      { id: 'stock-hiking-10', title: 'Продукты с запасом на задержку', checked: false },
      {
        id: 'stock-hiking-11',
        title: 'Посуда и оборудование для приготовления еды с учётом правил маршрута',
        checked: false,
      },
      { id: 'stock-hiking-12', title: 'Индивидуальная аптечка и личные лекарства', checked: false },
      { id: 'stock-hiking-13', title: 'Средства защиты от солнца и насекомых', checked: false },
      { id: 'stock-hiking-14', title: 'Пакеты, чтобы унести весь мусор', checked: false },
    ],
  },
  {
    id: 'stock-road-trip',
    tripId: '',
    title: 'Автопутешествие',
    items: [
      {
        id: 'stock-road-trip-0',
        title: 'Водительское удостоверение и документы на автомобиль',
        checked: false,
      },
      {
        id: 'stock-road-trip-1',
        title: 'Проверить страховку и требования по маршруту',
        checked: false,
      },
      {
        id: 'stock-road-trip-2',
        title: 'Проверить шины, свет, жидкости и состояние автомобиля',
        checked: false,
      },
      {
        id: 'stock-road-trip-3',
        title: 'Проверить запасное колесо или ремкомплект и инструменты',
        checked: false,
      },
      {
        id: 'stock-road-trip-4',
        title: 'Проверить наличие обязательного аварийного оснащения',
        checked: false,
      },
      {
        id: 'stock-road-trip-5',
        title: 'Спланировать маршрут, заправки и остановки для отдыха',
        checked: false,
      },
      { id: 'stock-road-trip-6', title: 'Скачать офлайн-карту', checked: false },
      {
        id: 'stock-road-trip-7',
        title: 'Уточнить платные дороги, парковки и способы оплаты',
        checked: false,
      },
      {
        id: 'stock-road-trip-8',
        title: 'Автомобильная зарядка и держатель телефона',
        checked: false,
      },
      { id: 'stock-road-trip-9', title: 'Вода, перекус и влажные салфетки', checked: false },
      { id: 'stock-road-trip-10', title: 'Подготовить детское кресло, если нужно', checked: false },
      { id: 'stock-road-trip-11', title: 'Сохранить контакты помощи на дороге', checked: false },
    ],
  },
  {
    id: 'stock-children',
    tripId: '',
    title: 'Поездка с ребёнком',
    items: [
      {
        id: 'stock-children-0',
        title: 'Документы ребёнка и необходимые разрешения на поездку',
        checked: false,
      },
      {
        id: 'stock-children-1',
        title: 'Проверить условия перевозки детей и багажа',
        checked: false,
      },
      {
        id: 'stock-children-2',
        title: 'Уточнить наличие детской кроватки и удобств в жилье',
        checked: false,
      },
      {
        id: 'stock-children-3',
        title: 'Подготовить питание, воду и привычный перекус',
        checked: false,
      },
      {
        id: 'stock-children-4',
        title: 'Взять сменную одежду в дорогу и запас белья',
        checked: false,
      },
      {
        id: 'stock-children-5',
        title: 'Подгузники или дорожный горшок при необходимости',
        checked: false,
      },
      { id: 'stock-children-6', title: 'Влажные салфетки и средства гигиены', checked: false },
      { id: 'stock-children-7', title: 'Личные лекарства и контакты врача', checked: false },
      { id: 'stock-children-8', title: 'Любимая игрушка и вещи для сна', checked: false },
      { id: 'stock-children-9', title: 'Книги, игры или скачанные мультфильмы', checked: false },
      { id: 'stock-children-10', title: 'Коляска или переноска при необходимости', checked: false },
      {
        id: 'stock-children-11',
        title: 'Спланировать остановки, сон и время для отдыха',
        checked: false,
      },
    ],
  },
  {
    id: 'stock-business',
    tripId: '',
    title: 'Командировка',
    items: [
      { id: 'stock-business-0', title: 'Подтвердить расписание встреч и адреса', checked: false },
      { id: 'stock-business-1', title: 'Сохранить контакты принимающей стороны', checked: false },
      {
        id: 'stock-business-2',
        title: 'Подготовить рабочие документы и презентации',
        checked: false,
      },
      {
        id: 'stock-business-3',
        title: 'Сохранить резервную копию материалов офлайн',
        checked: false,
      },
      { id: 'stock-business-4', title: 'Ноутбук и зарядное устройство', checked: false },
      { id: 'stock-business-5', title: 'Переходники для экрана и розеток', checked: false },
      {
        id: 'stock-business-6',
        title: 'Проверить доступ к рабочим сервисам и связи',
        checked: false,
      },
      { id: 'stock-business-7', title: 'Одежда и обувь для встреч', checked: false },
      { id: 'stock-business-8', title: 'Наушники для звонков', checked: false },
      { id: 'stock-business-9', title: 'Уточнить правила возмещения расходов', checked: false },
      {
        id: 'stock-business-10',
        title: 'Подготовить место для сохранения чеков и билетов',
        checked: false,
      },
    ],
  },
  {
    id: 'stock-home',
    tripId: '',
    title: 'Перед выходом из дома',
    items: [
      {
        id: 'stock-home-0',
        title: 'Проверить документы, билеты, деньги и телефон',
        checked: false,
      },
      {
        id: 'stock-home-1',
        title: 'Проверить время отправления и дорогу до вокзала или аэропорта',
        checked: false,
      },
      { id: 'stock-home-2', title: 'Закрыть окна и балкон', checked: false },
      { id: 'stock-home-3', title: 'Выключить плиту и ненужные электроприборы', checked: false },
      {
        id: 'stock-home-4',
        title: 'Проверить краны и необходимость перекрыть воду',
        checked: false,
      },
      {
        id: 'stock-home-5',
        title: 'Убрать скоропортящиеся продукты и вынести мусор',
        checked: false,
      },
      { id: 'stock-home-6', title: 'Организовать уход за растениями и питомцами', checked: false },
      { id: 'stock-home-7', title: 'Проверить свет и кондиционер', checked: false },
      { id: 'stock-home-8', title: 'Взять ключи и закрыть дверь', checked: false },
      { id: 'stock-home-9', title: 'Сообщить близким об отъезде', checked: false },
    ],
  },
]

export const initialParticipants: Participant[] = []
export const initialExpenses: Expense[] = []
