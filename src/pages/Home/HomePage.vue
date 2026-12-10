<template>
  <div
    :class="style.landing"
    id="top">
    <header :class="[style.wrap, style.nav]">
      <AppLink
        :class="style.logo"
        to="#top">
        Tripper.
      </AppLink>
      <nav :class="style.navlinks">
        <AppLink to="#features">Возможности</AppLink>
        <AppLink to="#how">Как это работает</AppLink>
      </nav>
      <div :class="style.actions">
        <Button
          to="/login"
          variant="secondary">
          Войти
        </Button>
      </div>
    </header>
    <main>
      <section :class="[style.wrap, style.hero]">
        <SectionHeader
          :class="style.heroHeading"
          level="h1"
          header="Мир большой.
          Планы — ваши."
          paragraph="Куда бы вы ни отправились, соберите маршрут, интересные места и планы с друзьями в одном пространстве." />
        <Button to="/login">
          Создать поездку
          <PhArrowRight :size="20" />
        </Button>
        <div :class="style.stage">
          <svg
            :class="style.routeBg"
            preserveAspectRatio="none"
            viewBox="0 0 1100 440">
            <defs>
              <pattern
                height="48"
                id="mesh"
                patternUnits="userSpaceOnUse"
                width="48">
                <path
                  d="M48 0H0V48"
                  fill="none"
                  stroke="#ffffff"
                  stroke-opacity=".055"></path>
              </pattern>
            </defs>
            <rect
              fill="url(#mesh)"
              height="440"
              width="1100"></rect>
            <g
              fill="none"
              stroke="#c5d6c9"
              stroke-opacity=".22">
              <path d="M-50 330C150 50 320 480 530 240S900 20 1150 150"></path>
              <path d="M-50 350C150 70 320 500 530 260S900 40 1150 170"></path>
              <path d="M-50 370C150 90 320 520 530 280S900 60 1150 190"></path>
            </g>
            <path
              d="M0 250Q180 40 360 220T720 250T1100 90"
              fill="none"
              stroke="#d5e4d7"
              stroke-dasharray="6 9"
              stroke-opacity=".5"
              stroke-width="2"></path>
          </svg>
          <div :class="style.side">
            <Card :class="[style.mini, style.photoMini]">
              <div :class="style.miniPhoto">
                <div :class="style.landmarkCaption">
                  <strong>Тадж-Махал</strong>
                  <small>Агра, Индия</small>
                </div>
              </div>
              <PhMapPin :size="24" />
              <h3>Хочу посетить</h3>
              <Badge :class="style.tag">Достопримечательности</Badge>
              <Badge :class="style.tag">Кафе</Badge>
              <Badge :class="style.tag">Музеи</Badge>
            </Card>
            <Card :class="[style.mini, style.dark]">
              <PhUsers :size="24" />
              <h3>Вместе в путь</h3>
              <div :class="style.avatar">
                <Avatar
                  size="sm"
                  name="А" />
                <Avatar
                  size="sm"
                  name="М" />
                <Avatar
                  size="sm"
                  name="К" />
                <Avatar
                  size="sm"
                  name="+" />
              </div>
            </Card>
          </div>
          <Card :class="style.mock">
            <div :class="style.mockbar">
              <b>Tripper.</b>
              <span>Мои поездки / Новая поездка</span>
              <div :class="style.dots">
                <i></i>
                <i></i>
                <i></i>
              </div>
            </div>
            <div :class="style.mockbody">
              <div :class="style.triphead">
                <div>
                  <p>ПРЕДСТОЯЩАЯ ПОЕЗДКА</p>
                  <h3>Наше путешествие</h3>
                  <p>7 дней · 3 участника</p>
                </div>
                <div :class="style.avatar">
                  <Avatar
                    size="sm"
                    name="А" />
                  <Avatar
                    size="sm"
                    name="М" />
                  <Avatar
                    size="sm"
                    name="К" />
                </div>
              </div>
              <div :class="style.tabs">
                <span :class="[style.tab, style.selected]">День 1</span>
                <span :class="style.tab">День 2</span>
                <span :class="style.tab">День 3</span>
              </div>
              <div :class="style.events">
                <div :class="style.event">
                  <span :class="style.time">09:00</span>
                  <PhClock :size="24" />
                  <div>
                    <strong>Начало путешествия</strong>
                    <span :class="style.small">Отправление</span>
                  </div>
                </div>
                <div :class="style.event">
                  <span :class="style.time">12:30</span>
                  <PhClock :size="24" />
                  <div>
                    <strong>Обед</strong>
                    <span :class="style.small">Свободное время</span>
                  </div>
                </div>
                <div :class="style.event">
                  <span :class="style.time">16:00</span>
                  <PhClock :size="24" />
                  <div>
                    <strong>Прогулка</strong>
                    <span :class="style.small">Исследуем окрестности</span>
                  </div>
                </div>
              </div>
              <div :class="[style.small, style.addEvent]">＋ Добавить событие</div>
            </div>
          </Card>
          <div :class="style.side">
            <Card :class="style.mini">
              <PhListChecks :size="24" />
              <h3>Перед поездкой</h3>
              <div :class="style.checkRow">
                <span :class="[style.staticCheck, style.checked]">✓</span>
                Документы
              </div>
              <div :class="style.checkRow">
                <span :class="style.staticCheck"></span>
                Собрать вещи
              </div>
              <div :class="style.checkRow">
                <span :class="style.staticCheck"></span>
                Проверить планы
              </div>
            </Card>
            <Card :class="style.mini">
              <PhCalendarBlank :size="24" />
              <h3>7 дней</h3>
              <p :class="style.small">Столько впечатлений впереди.</p>
            </Card>
          </div>
        </div>
        <SectionHeader
          :class="style.stripHead"
          level="h2"
          header="Для любых путешествий" />
        <div :class="style.photoStrip">
          <figure>
            <img
              alt="Горный пейзаж"
              loading="lazy"
              src="@/assets/images/mountains.jpg" />
            <figcaption>
              <strong>На природу</strong>
              <span>Соберите точки маршрута, смотровые площадки и остановки по пути.</span>
            </figcaption>
          </figure>
          <figure>
            <img
              alt="Историческая достопримечательность"
              loading="lazy"
              src="@/assets/images/taj-mahal.jpg" />
            <figcaption>
              <strong>В исторический город</strong>
              <span>Сохраняйте музеи, кафе и главные достопримечательности в одном списке.</span>
            </figcaption>
          </figure>
          <figure>
            <img
              alt="Морское побережье"
              loading="lazy"
              src="@/assets/images/ocean.jpg" />
            <figcaption>
              <strong>К морю</strong>
              <span>Планируйте пляжи, прогулки и места, куда хочется вернуться на закате.</span>
            </figcaption>
          </figure>
        </div>
      </section>
      <section
        :class="[style.wrap, style.section]"
        id="features">
        <SectionHeader
          :class="style.sectionHead"
          header="Всё важное.&#10;В одном путешествии."
          paragraph="Один сервис для подготовки, планирования и самой поездки." />
        <div :class="style.bento">
          <Card :class="style.tile">
            <div :class="style.actions">
              <PhPath :size="24" />
              <h3>Планы по дням</h3>
            </div>
            <div :class="[style.tileDemo, style.scheduleCard]">
              <div :class="style.tileDemoHead">
                <div>
                  <div :class="style.tileDemoTitle">План на день</div>
                  <div :class="style.tileDemoSubtitle">Пример расписания поездки</div>
                </div>
              </div>
              <div :class="style.scheduleShell">
                <div :class="style.schedule">
                  <span>09:00</span>
                  <b>Начало дня</b>
                  <span>12:30</span>
                  <b>Обед</b>
                  <span>16:00</span>
                  <b>Прогулка</b>
                </div>
              </div>
            </div>
            <div :class="style.tileCopy">
              <p>
                Добавляйте события и собирайте маршрут в удобном порядке — от первого утра до
                последнего вечера.
              </p>
            </div>
          </Card>
          <Card :class="style.tile">
            <div :class="style.actions">
              <PhMapPin :size="24" />
              <h3>Места, которые хочется увидеть</h3>
            </div>
            <div :class="style.tileDemo">
              <div :class="style.placePhoto">
                <div :class="style.landmarkCaption">
                  <strong>Тадж-Махал</strong>
                  <small>Агра, Индия</small>
                </div>
              </div>
              <div :class="style.placeTags">
                <Badge variant="neutral">Достопримечательности</Badge>
                <Badge variant="neutral">Кафе</Badge>
                <Badge variant="neutral">Музеи</Badge>
                <Badge variant="neutral">Избранное</Badge>
              </div>
            </div>
            <div>
              <p>
                Это карточка сохранённого места: вы можете собрать отдельный список локаций и потом
                быстро вернуть их в маршрут.
              </p>
            </div>
          </Card>
          <Card :class="style.tile">
            <PhListChecks :size="24" />
            <div :class="[style.tileDemo, style.checks]">
              <div :class="style.checkRow">
                <span :class="[style.staticCheck, style.checked]">✓</span>
                Документы
              </div>
              <div :class="style.checkRow">
                <span :class="style.staticCheck"></span>
                Собрать вещи
              </div>
            </div>
            <div>
              <h3>Ничего не забыть</h3>
              <p>Создавайте чек-листы вещей и дел перед отправлением.</p>
            </div>
          </Card>
          <Card :class="style.tile">
            <PhUsers :size="24" />
            <div :class="[style.tileDemo, style.people]">
              <div :class="style.avatar">
                <Avatar
                  size="sm"
                  name="А" />
                <Avatar
                  size="sm"
                  name="М" />
                <Avatar
                  size="sm"
                  name="К" />
                <Avatar
                  size="sm"
                  name="+" />
              </div>
              <small>Пригласить попутчика</small>
            </div>
            <div>
              <h3>Вместе удобнее</h3>
              <p>Приглашайте попутчиков по ссылке или QR-коду.</p>
            </div>
          </Card>
          <Card :class="style.tile">
            <PhWallet :size="24" />
            <div :class="[style.tileDemo, style.budget]">
              <small>Всего расходов</small>
              <strong>12 500 ₽</strong>
              <div>
                <i></i>
                <i></i>
                <i></i>
              </div>
            </div>
            <div>
              <h3>Расходы под рукой</h3>
              <p>Собирайте информацию о расходах в рамках поездки.</p>
            </div>
          </Card>
        </div>
      </section>
      <section
        :class="[style.wrap, style.section, style.how]"
        id="how">
        <div>
          <SectionHeader
            header="Путешествуйте так, как хочется вам."
            paragraph="Tripper не навязывает готовые маршруты. Вы сами решаете, куда поехать, что посмотреть и с кем разделить поездку." />
          <Button to="/login">
            Создать поездку
            <PhArrowRight :size="20" />
          </Button>
        </div>
        <div :class="style.journey">
          <div>
            <PhCalendarBlank :size="24" />
            <span>Выберите даты и создайте поездку</span>
          </div>
          <div>
            <PhMapPin :size="24" />
            <span>Сохраните места и составьте план</span>
          </div>
          <div>
            <PhUsers :size="24" />
            <span>Поделитесь планом с попутчиками</span>
          </div>
        </div>
      </section>
      <div :class="style.wrap">
        <section :class="style.cta">
          <SectionHeader header="Следующая поездка начинается здесь.">
            <template #actions>
              <Button
                to="/login"
                variant="secondary">
                Создать поездку
                <PhArrowRight :size="20" />
              </Button>
            </template>
          </SectionHeader>
        </section>
        <footer :class="style.footer">
          <AppLink
            :class="style.logo"
            to="#top">
            Tripper.
          </AppLink>
          <AppLink to="#features">Возможности</AppLink>
          <p>Планируйте. Исследуйте. Путешествуйте.</p>
        </footer>
      </div>
    </main>
  </div>
</template>
<script lang="ts">
import { defineComponent } from 'vue'
import {
  PhArrowRight,
  PhCalendarBlank,
  PhClock,
  PhListChecks,
  PhMapPin,
  PhPath,
  PhUsers,
  PhWallet,
} from '@phosphor-icons/vue'
import { Button, Card, Badge, Avatar } from '@/components/ui'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import AppLink from '@/components/navigation/AppLink.vue'
import style from './HomePage.module.scss'
export default defineComponent({
  name: 'HomePage',
  components: {
    Button,
    Card,
    Badge,
    Avatar,
    SectionHeader,
    AppLink,
    PhArrowRight,
    PhCalendarBlank,
    PhClock,
    PhListChecks,
    PhMapPin,
    PhPath,
    PhUsers,
    PhWallet,
  },
  data() {
    return { style }
  },
})
</script>
