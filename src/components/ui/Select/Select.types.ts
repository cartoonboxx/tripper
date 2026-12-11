export type SelectValue = string | { id: string } | null

export interface SelectProps {
  modelValue?: SelectValue
  size?: 'sm' | 'md' | 'lg'
  label?: string
  options: { label: string; value: SelectValue; disabled?: boolean }[]
  disabled?: boolean
  required?: boolean
}

export interface SelectEmits {
  'update:modelValue': [value: SelectValue]
}
