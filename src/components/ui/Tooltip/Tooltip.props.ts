import type { PropType } from 'vue'
import type { TooltipPosition } from './Tooltip.types'

export const componentProps = {
  text: { type: String, required: true, default: '' },
  position: {
    type: String as PropType<TooltipPosition>,
    default: 'bottom',
    validator: (value: string) => ['top', 'right', 'bottom', 'left'].includes(value),
  },
  appearance: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
}
