<template>
  <div :class="style.kitPage">
    <SectionHeader
      header="UI-kit"
      level="h1"
      paragraph="Все компоненты системы, варианты и интерактивные состояния."
      :class="style.kitHeader">
      <template #actions>
        <Badge>{{ catalog.length }} компонентов UI</Badge>
      </template>
    </SectionHeader>
    <nav :class="style.catalogNav">
      <a
        v-for="item in catalog"
        :key="item.id"
        :href="'#' + item.id">
        {{ item.name }}
      </a>
      <a href="#compositions">Готовые блоки</a>
    </nav>
    <section :class="style.kitSection">
      <SectionHeader
        header="Цвет, типографика и геометрия"
        level="h2" />
      <div :class="style.colorGrid">
        <div
          v-for="color in colors"
          :key="color.token"
          :class="style.colorCard">
          <span
            :class="style.colorSwatch"
            :style="{ background: 'var(' + color.token + ')' }" />
          <strong>{{ color.name }}</strong>
          <code>{{ color.token }}</code>
          <small>{{ color.value }}</small>
        </div>
      </div>
      <div :class="style.foundationGrid">
        <div>
          <h3>Отступы</h3>
          <div :class="style.spaceSamples">
            <div
              v-for="space in spaces"
              :key="space">
              <span :style="{ width: 'var(--space-' + space + ')' }" />
              <code>space-{{ space }}</code>
            </div>
          </div>
        </div>
        <div>
          <h3>Скругления</h3>
          <div :class="style.radiusSamples">
            <div
              v-for="radius in radii"
              :key="radius"
              :style="{ borderRadius: 'var(--radius-' + radius + ')' }">
              <code>{{ radius }}</code>
            </div>
          </div>
          <p :class="sharedStyle.subtle">Основной текст — 16 px, вспомогательный — 12–14 px.</p>
        </div>
      </div>
      <div :class="style.iconSamples">
        <component
          v-for="(icon, i) in iconSamples"
          :is="icon"
          :key="i"
          :size="28"
          weight="regular" />
      </div>
    </section>
    <section
      id="tooltip"
      :class="style.kitSection">
      <SectionHeader
        header="Tooltip"
        paragraph="Подсказки при наведении и фокусе."
        level="h2" />
      <div :class="style.kitRow">
        <Tooltip text="Подсказка снизу">
          <Button variant="secondary">Tooltip bottom</Button>
        </Tooltip>
        <Tooltip
          text="Подсказка сверху"
          position="top">
          <Button variant="secondary">Tooltip top</Button>
        </Tooltip>
        <Tooltip
          text="Подсказка слева"
          position="left">
          <Button variant="secondary">Tooltip left</Button>
        </Tooltip>
        <Tooltip
          text="Подсказка справа"
          position="right">
          <Button variant="secondary">Tooltip right</Button>
        </Tooltip>
      </div>
    </section>
    <section
      id="buttons"
      :class="style.kitSection">
      <h2>Button</h2>
      <p :class="sharedStyle.subtle">Варианты, размеры, кнопки с иконками и ссылка.</p>
      <div :class="style.kitRow">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button disabled>Disabled</Button>
      </div>
      <div :class="style.kitRow">
        <Button size="sm">Small</Button>
        <Button>Medium</Button>
        <Button size="lg">Large</Button>
        <Button>
          <PhPlus :size="20" />
          Добавить поездку
        </Button>
        <Button icon-only>
          <PhPlus :size="20" />
        </Button>
        <Button
          to="/dashboard/trips"
          variant="secondary">
          К поездкам
          <PhArrowRight :size="20" />
        </Button>
      </div>
    </section>
    <section
      id="fields"
      :class="style.kitSection">
      <h2>Input</h2>
      <h3>Размеры S, M, L</h3>
      <div :class="style.sizeGrid">
        <Input
          v-for="size in fieldSizes"
          :key="size.value"
          v-model="text"
          :size="size.value"
          :label="`Input ${size.label}`"
          placeholder="Введите текст">
          <template #prefix><PhMagnifyingGlass :size="20" /></template>
        </Input>
      </div>
      <div :class="style.demoGrid">
        <Input
          v-model="text"
          label="Название поездки"
          placeholder="Например, неделя в Италии" />
        <Input
          v-model="search"
          label="Поиск"
          placeholder="Найти место…"
          size="sm">
          <template #prefix><PhMagnifyingGlass :size="20" /></template>
        </Input>
        <Input
          v-model="date"
          label="Дата поездки"
          type="date" />
        <Input placeholder="Поле без подписи" />
        <Input
          v-model="text"
          type="textarea"
          label="Многострочные заметки"
          placeholder="Планы и впечатления…" />
        <Input
          label="Обязательное поле"
          required
          placeholder="Введите значение" />
        <Input
          label="Поле с ошибкой"
          model-value=""
          error="Укажите название поездки" />
        <Input
          label="Только чтение"
          model-value="Флоренция"
          readonly />
        <Input
          label="Недоступное поле"
          model-value="Данные недоступны"
          disabled />
        <Input
          label="Число участников"
          type="number"
          model-value="3"
          min="1" />
      </div>
      <p :class="style.modelValue">Текущее значение: {{ text || '—' }}</p>
    </section>
    <section
      id="selects"
      :class="style.kitSection">
      <h2>Select</h2>
      <h3>Размеры S, M, L</h3>
      <div :class="style.sizeGrid">
        <Select
          v-for="size in fieldSizes"
          :key="size.value"
          v-model="destination"
          :size="size.value"
          :label="`Select ${size.label}`"
          :options="destinations" />
      </div>
      <div :class="style.demoGrid">
        <Select
          v-model="destination"
          label="Направление"
          :options="destinations" />
        <Select :options="destinations" />
        <Select
          model-value="russia"
          label="Недоступный список"
          :options="destinations"
          disabled />
      </div>
    </section>
    <section
      id="date-time"
      :class="style.kitSection">
      <SectionHeader
        header="DateTimePicker"
        paragraph="Календарь и время в плавающем окне. Значения можно вводить с клавиатуры." />
      <div :class="style.demoGrid">
        <DateTimePicker
          v-model="pickerDate"
          label="Дата в календаре"
          min="2026-11-01"
          max="2026-12-31" />
        <DateTimePicker
          v-model="pickerTime"
          type="time"
          label="Время в списке"
          min="08:00"
          max="21:00" />
      </div>
    </section>
    <section
      id="tabs"
      :class="style.kitSection">
      <h2>Tab</h2>
      <h3>Pill</h3>
      <div :class="style.kitRow">
        <Tab
          v-for="(label, i) in tabLabels"
          :key="label"
          :active="pill === i"
          @click="pill = i">
          {{ label }}
        </Tab>
        <Tab disabled>Недоступна</Tab>
      </div>
      <h3>Line</h3>
      <div :class="style.kitRow">
        <Tab
          v-for="(label, i) in lineLabels"
          :key="label"
          variant="line"
          :active="line === i"
          @click="line = i">
          {{ label }}
        </Tab>
      </div>
      <h3>Vertical</h3>
      <div :class="style.verticalTabs">
        <Tab
          v-for="(label, i) in ['День 1', 'День 2', 'День 3']"
          :key="label"
          variant="vertical"
          :active="vertical === i"
          @click="vertical = i">
          {{ label }}
          <small>10–12 ноября</small>
        </Tab>
      </div>
    </section>
    <section
      id="badges"
      :class="style.kitSection">
      <h2>Badge</h2>
      <div :class="style.kitRow">
        <Badge>Предстоящая</Badge>
        <Badge variant="neutral">В архиве</Badge>
        <Badge variant="orange">Идея для поездки</Badge>
      </div>
    </section>
    <section
      id="avatars"
      :class="style.kitSection">
      <h2>Avatar</h2>
      <div :class="style.kitRow">
        <Avatar
          name="Александр"
          size="sm" />
        <Avatar
          name="Мария Петрова"
          color="#f6e8dd" />
        <Avatar
          name="Дмитрий Иванов"
          size="lg"
          color="#e2e9f1" />
      </div>
    </section>
    <section
      id="cards"
      :class="style.kitSection">
      <h2>Card</h2>
      <div :class="style.demoGrid">
        <Card :class="style.demoCard">
          <span :class="sharedStyle.softIcon"><PhCompass :size="24" /></span>
          <h3>Обычная карточка</h3>
          <p>Планы, места и маленькие детали путешествия.</p>
        </Card>
        <Card
          interactive
          :class="style.demoCard">
          <span :class="sharedStyle.softIcon"><PhCalendarDots :size="24" /></span>
          <h3>Интерактивная карточка</h3>
          <p>Наведите курсор, чтобы увидеть состояние hover.</p>
          <Button
            variant="ghost"
            size="sm"
            @click="modal = true">
            Посмотреть подробнее
          </Button>
        </Card>
      </div>
    </section>
    <section
      id="checkboxes"
      :class="style.kitSection">
      <h2>Checkbox</h2>
      <div :class="style.kitRow">
        <Checkbox
          v-model="checked"
          label="Паспорт в чемодане" />
        <Checkbox label="Не отмечено" />
        <Checkbox
          :model-value="true"
          disabled
          label="Отмечено, недоступно" />
        <Checkbox
          disabled
          label="Недоступно" />
      </div>
      <p :class="style.modelValue">{{ checked ? 'Пункт выполнен' : 'Пункт ещё не выполнен' }}</p>
    </section>
    <section
      id="switches"
      :class="style.kitSection">
      <h2>Switch</h2>
      <div :class="style.switchGrid">
        <div :class="style.switchDemo">
          <span>Переключатель</span>
          <Switch
            v-model="enabled"
            label="Переключатель" />
        </div>
        <div :class="style.switchDemo">
          <span>Выключен</span>
          <Switch label="Выключенный переключатель" />
        </div>
        <div :class="style.switchDemo">
          <span>Недоступен</span>
          <Switch
            :model-value="true"
            disabled
            label="Недоступный переключатель" />
        </div>
      </div>
      <p :class="style.modelValue">
        {{ enabled ? 'Включено' : 'Выключено' }}
      </p>
    </section>
    <section
      id="empty"
      :class="style.kitSection">
      <h2>EmptyState</h2>
      <Card>
        <EmptyState
          title="Здесь начнётся путешествие"
          description="Добавьте первую поездку, чтобы собрать планы, места и впечатления вместе."
          :icon="PhCompass">
          <Button @click="tripForm = true">
            <PhPlus :size="20" />
            Создать первую поездку
          </Button>
        </EmptyState>
      </Card>
    </section>
    <section
      id="modals"
      :class="style.kitSection">
      <h2>Modal</h2>
      <p :class="sharedStyle.subtle">
        Закрытие по Escape, фону или кнопке. Фокус возвращается к вызвавшему элементу. На телефоне —
        панель снизу, которую можно закрыть свайпом за ручку.
      </p>
      <div :class="style.kitRow">
        <Button @click="modal = true">Открыть Modal</Button>
        <Button
          variant="secondary"
          @click="wideModal = true">
          Открыть широкий Modal
        </Button>
      </div>
    </section>
    <section
      id="floating-popups"
      :class="style.kitSection">
      <SectionHeader
        header="FloatingPopup"
        paragraph="Плавающее окно с действиями рядом с кнопкой. Закрывается по Escape или клику снаружи." />
      <FloatingPopup v-model:open="floatingPopup">
        <template #target>
          <Button variant="secondary"><span>Действия</span></Button>
        </template>
        <template #default="{ close }">
          <Button
            variant="ghost"
            @click="selectPopupAction('Редактировать поездку', close)">
            Редактировать поездку
          </Button>
          <Button
            variant="ghost"
            @click="selectPopupAction('Копировать ссылку', close)">
            Копировать ссылку
          </Button>
          <Button
            variant="ghost"
            disabled>
            Архивировать поездку
          </Button>
          <Button
            variant="danger"
            @click="selectPopupAction('Удалить поездку', close)">
            Удалить поездку
          </Button>
        </template>
      </FloatingPopup>
      <p
        v-if="popupAction"
        :class="style.modelValue">
        Выбрано: {{ popupAction }}
      </p>
    </section>
    <section
      id="drawers"
      :class="style.kitSection">
      <h2>Drawer</h2>
      <p :class="sharedStyle.subtle">Подробности в боковой панели; на телефоне — во всю ширину.</p>
      <Button
        variant="secondary"
        @click="drawer = true">
        Открыть Drawer
      </Button>
    </section>
    <section
      id="compositions"
      :class="style.kitSection">
      <h2>Готовые блоки системы</h2>
      <p :class="sharedStyle.subtle">
        TripCard, TripForm, EventForm, InviteForm и навигация используют те же компоненты и токены.
      </p>
      <div :class="style.compositionPreview">
        <TripCard
          v-if="demoTrip"
          :trip="demoTrip" />
      </div>
      <div :class="style.kitRow">
        <Button
          variant="secondary"
          @click="tripForm = true">
          TripForm — новая поездка
        </Button>
        <Button
          v-if="demoTrip"
          variant="secondary"
          @click="eventForm = true">
          EventForm — событие
        </Button>
        <Button
          v-if="demoTrip"
          variant="secondary"
          @click="inviteForm = true">
          InviteForm — приглашение
        </Button>
        <Button
          v-if="demoTrip"
          :to="'/dashboard/trips/' + demoTrip.id + '/plan'"
          variant="ghost">
          TripLayout — обзор поездки
        </Button>
      </div>
      <p :class="sharedStyle.subtle">
        AppLayout и MobileNavigation видны на этой странице. На мобильном экране разделы
        переключаются нижними вкладками.
      </p>
    </section>
    <Modal
      :open="modal"
      title="Планы на новый день"
      @close="modal = false">
      <div :class="sharedStyle.formStack">
        <Input
          label="Название события"
          placeholder="Например, прогулка у реки" />
        <p :class="sharedStyle.subtle">
          Плавное открытие и закрытие. На телефоне потяните ручку вниз.
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            @click="modal = false">
            Отмена
          </Button>
          <Button @click="modal = false">Готово</Button>
        </div>
      </div>
    </Modal>
    <Modal
      :open="wideModal"
      :breakpoints="[0, 0.6, 1]"
      :initial-breakpoint="0.6"
      title="Широкое модальное окно"
      wide
      @close="wideModal = false">
      <p>Больше места для сложных форм и подробной информации.</p>
      <div :class="style.demoGrid">
        <Input
          label="Название"
          placeholder="Новое путешествие" />
        <Select
          label="Направление"
          :options="destinations"
          model-value="italy" />
      </div>
      <div :class="sharedStyle.formActions">
        <Button @click="wideModal = false">Закрыть</Button>
      </div>
    </Modal>
    <Drawer
      :open="drawer"
      title="Детали путешествия"
      @close="drawer = false">
      <Badge>Предстоящая поездка</Badge>
      <h3 :class="style.drawerHeading">Флоренция ждёт</h3>
      <p :class="sharedStyle.subtle">
        Боковая панель сохраняет контекст страницы. Здесь можно показывать сведения о месте или
        событии.
      </p>
      <Input
        label="Заметка"
        placeholder="Что важно не забыть?" />
      <template #footer>
        <Button @click="drawer = false">Готово</Button>
      </template>
    </Drawer>
    <TripForm
      :open="tripForm"
      @close="tripForm = false" />
    <EventForm
      v-if="demoTrip"
      :open="eventForm"
      :trip-id="demoTrip.id"
      :day="demoTrip.start"
      @close="eventForm = false" />
    <InviteForm
      v-if="demoTrip"
      :open="inviteForm"
      :trip-id="demoTrip.id"
      @close="inviteForm = false" />
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { defineComponent, markRaw } from 'vue'
import {
  PhArrowRight,
  PhCalendarDots,
  PhCompass,
  PhMagnifyingGlass,
  PhPlus,
} from '@phosphor-icons/vue'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Drawer,
  DateTimePicker,
  EmptyState,
  FloatingPopup,
  Input,
  Modal,
  Select,
  Switch,
  Tab,
  Tooltip,
} from '@/components/ui'
import TripCard from '@/components/trip/TripCard/TripCard.vue'
import TripForm from '@/components/trip/TripForm/TripForm.vue'
import EventForm from '@/components/trip/EventForm/EventForm.vue'
import InviteForm from '@/components/trip/InviteForm/InviteForm.vue'
import { useTravelStore } from '@/stores/travel'
import {
  catalog,
  destinations,
  tabLabels,
  lineLabels,
  colors,
  spaces,
  radii,
  iconSamples,
  fieldSizes,
} from './UiKitPage.data'
import style from './UiKitPage.module.scss'
import sharedStyle from '@/styles/shared.module.scss'

export default defineComponent({
  name: 'UiKitPage',
  components: {
    SectionHeader,
    Avatar,
    Badge,
    Button,
    Card,
    Checkbox,
    Drawer,
    DateTimePicker,
    EmptyState,
    FloatingPopup,
    Input,
    Modal,
    Select,
    Switch,
    Tab,
    Tooltip,
    TripCard,
    TripForm,
    EventForm,
    InviteForm,
    PhArrowRight,
    PhCalendarDots,
    PhCompass,
    PhMagnifyingGlass,
    PhPlus,
  },
  data() {
    return {
      sharedStyle,
      style,
      catalog,
      destinations,
      fieldSizes,
      tabLabels,
      lineLabels,
      colors,
      spaces,
      radii,
      iconSamples: markRaw(iconSamples),
      PhCompass: markRaw(PhCompass),
      text: '',
      search: '',
      date: '',
      pickerDate: '2026-11-12',
      pickerTime: '10:30',
      destination: 'italy',
      pill: 0,
      line: 0,
      vertical: 0,
      checked: true,
      enabled: true,
      modal: false,
      wideModal: false,
      drawer: false,
      floatingPopup: false,
      popupAction: '',
      tripForm: false,
      eventForm: false,
      inviteForm: false,
    }
  },
  methods: {
    selectPopupAction(action: string, close: () => void) {
      this.popupAction = action
      close()
    },
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    demoTrip() {
      return this.store.trips.find((trip) => trip.role === 'organizer' && !trip.archived)
    },
  },
})
</script>
