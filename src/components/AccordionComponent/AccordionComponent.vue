<template>
  <details
    :class="style.accordion"
    :open="defaultOpen">
    <summary :class="style.summary">
      <PhCaretRight
        :class="style.caret"
        :size="16" />
      {{ title }}
    </summary>
    <slot />
  </details>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { PhCaretRight } from '@phosphor-icons/vue'
import style from './AccordionComponent.module.scss'

export default defineComponent({
  name: 'AccordionComponent',
  components: { PhCaretRight },
  props: {
    title: { type: String, required: true },
    defaultOpen: Boolean,
  },
  data() {
    return { style }
  },
})
</script>
