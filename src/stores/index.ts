import { useAnalysisStore } from './analysis'
import { useTravelStore } from './travel'
import { useUtilsStore } from './utils'

export const stores = {
  $analysisStore: useAnalysisStore,
  $travelStore: useTravelStore,
  $utilsStore: useUtilsStore,
}

export type GlobalStores = {
  [Key in keyof typeof stores]: ReturnType<(typeof stores)[Key]>
}
