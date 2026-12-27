import { defineComponent } from 'vue'

export default defineComponent({
  data() {
    return { now: Date.now(), minuteTimer: 0 }
  },
  mounted() {
    this.updateTime()
  },
  beforeUnmount() {
    window.clearTimeout(this.minuteTimer)
  },
  methods: {
    updateTime() {
      this.now = Date.now()
      this.minuteTimer = window.setTimeout(this.updateTime, 60000 - (this.now % 60000))
    },
  },
})
