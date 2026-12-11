import type { PropType } from 'vue'
import type { SelectProps } from './Select.types'
export const componentProps = {
  appearance: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
  modelValue: { type: [String, Object] as PropType<SelectProps['modelValue']> },
  size: { type: String as PropType<SelectProps['size']>, default: 'md' },
  label: { type: String as PropType<SelectProps['label']>, default: '' },
  options: { type: Array as PropType<SelectProps['options']>, default: () => [] },
  disabled: { type: Boolean as PropType<SelectProps['disabled']> },
  required: { type: Boolean as PropType<SelectProps['required']> },
}
