<template>
  <span
    ref="anchor"
    :class="style.root"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @pointercancel="onPointerLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut">
    <slot />
    <span
      ref="panel"
      popover="manual"
      :class="[style.panel, appearance.panel]"
      :style="{ left: `${left}px`, top: `${top}px` }">
      {{ text }}
    </span>
  </span>
</template>
<script lang="ts">
import { defineComponent, markRaw } from 'vue'
import { componentProps } from './Tooltip.props'
import style from './TooltipBase.module.scss'

export default defineComponent({
  name: 'TooltipBase',
  props: componentProps,
  data() {
    return {
      style,
      hovered: false,
      focused: false,
      dismissed: false,
      left: 0,
      top: 0,
      observer: null as ResizeObserver | null,
      showTimer: null as ReturnType<typeof setTimeout> | null,
    }
  },
  watch: {
    text() {
      this.syncOpen()
    },
    position() {
      this.updatePosition()
    },
  },
  mounted() {
    window.addEventListener('resize', this.updatePosition)
    window.addEventListener('scroll', this.updatePosition, true)
    document.addEventListener('keydown', this.onKeyDown)
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = markRaw(new ResizeObserver(this.updatePosition))
      this.observer.observe(this.$refs.anchor as HTMLElement)
      this.observer.observe(this.$refs.panel as HTMLElement)
    }
  },
  beforeUnmount() {
    this.clearShowTimer()
    window.removeEventListener('resize', this.updatePosition)
    window.removeEventListener('scroll', this.updatePosition, true)
    document.removeEventListener('keydown', this.onKeyDown)
    this.observer?.disconnect()
  },
  methods: {
    onPointerLeave() {
      this.hovered = false
      this.syncOpen()
    },
    onFocusIn() {
      this.focused = true
      this.syncOpen()
    },
    onPointerEnter(event: PointerEvent) {
      if (event.pointerType === 'touch') return
      this.hovered = true
      this.syncOpen()
    },
    onFocusOut(event: FocusEvent) {
      if ((this.$refs.anchor as HTMLElement).contains(event.relatedTarget as Node | null)) return
      this.focused = false
      this.syncOpen()
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      this.dismissed = true
      this.syncOpen()
    },
    clearShowTimer() {
      if (this.showTimer === null) return
      clearTimeout(this.showTimer)
      this.showTimer = null
    },
    syncOpen() {
      const panel = this.$refs.panel as HTMLElement
      const active = this.hovered || this.focused
      if (!active) this.dismissed = false
      const open = active && !this.dismissed && !!this.text.trim()
      if (open) {
        if (panel.matches(':popover-open')) {
          this.updatePosition()
        } else if (this.showTimer === null) {
          this.showTimer = setTimeout(() => {
            this.showTimer = null
            panel.showPopover()
            this.updatePosition()
          }, 200)
        }
      } else {
        this.clearShowTimer()
        if (panel.matches(':popover-open')) panel.hidePopover()
      }
    },
    updatePosition() {
      const panel = this.$refs.panel as HTMLElement
      if (!panel.matches(':popover-open')) return
      const anchor = (this.$refs.anchor as HTMLElement).getBoundingClientRect()
      const gap = parseFloat(getComputedStyle(panel).getPropertyValue('--tooltip-gap')) || 8
      const width = panel.offsetWidth
      const height = panel.offsetHeight
      let x = anchor.left + (anchor.width - width) / 2
      let y = anchor.bottom + gap
      if (this.position === 'top') y = anchor.top - height - gap
      if (this.position === 'left' || this.position === 'right') {
        x = this.position === 'left' ? anchor.left - width - gap : anchor.right + gap
        y = anchor.top + (anchor.height - height) / 2
      }
      this.left = Math.max(gap, Math.min(x, window.innerWidth - width - gap))
      this.top = Math.max(gap, Math.min(y, window.innerHeight - height - gap))
    },
  },
})
</script>
