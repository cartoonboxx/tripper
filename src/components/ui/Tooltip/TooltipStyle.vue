<template>
  <TooltipBase
    v-bind="$props"
    :appearance="style">
    <slot />
  </TooltipBase>
</template>
<script lang="ts">
import { defineComponent } from 'vue'
import TooltipBase from './TooltipBase.vue'
import { componentProps } from './Tooltip.props'
import style from './TooltipStyle.module.scss'

export default defineComponent({
  name: 'Tooltip',
  components: { TooltipBase },
  props: componentProps,
  data() {
    return { style }
  },
})
</script>
