<template>
  <RouterView />
  <AppToast
    :key="store.notificationId"
    :message="store.toast"
    :variant="store.toastVariant" />
</template>
<script lang="ts">
import { installPressFeedback } from '@/utils/pressFeedback'
import { defineComponent } from 'vue'
import AppToast from '@/components/AppToast/AppToast.vue'
import { useUtilsStore } from '@/stores/utils'

export default defineComponent({
  name: 'App',
  components: { AppToast },
  data() {
    return {
      removePressFeedback: null as (() => void) | null,
    }
  },
  mounted() {
    this.removePressFeedback = installPressFeedback()
  },
  beforeUnmount() {
    this.removePressFeedback?.()
  },
  computed: {
    store(): ReturnType<typeof useUtilsStore> {
      return useUtilsStore()
    },
  },
  provide() {
    return { size: 20, weight: 'regular' }
  },
})
</script>
