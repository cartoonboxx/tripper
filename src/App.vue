<template>
  <RouterView />
  <AppToast
    :key="$utilsStore.notificationId"
    :message="$utilsStore.toast"
    :variant="$utilsStore.toastVariant" />
</template>
<script lang="ts">
import { installPressFeedback } from '@/utils/pressFeedback'
import { defineComponent } from 'vue'
import AppToast from '@/components/AppToast/AppToast.vue'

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
  provide() {
    return { size: 20, weight: 'regular' }
  },
})
</script>
