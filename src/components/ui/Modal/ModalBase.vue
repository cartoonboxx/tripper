<template>
  <Teleport to="body">
    <Transition
      appear
      :enter-active-class="appearance.overlayEnterActive"
      :leave-active-class="appearance.overlayLeaveActive"
      :enter-from-class="appearance.overlayEnterFrom"
      :leave-to-class="appearance.overlayLeaveTo"
      @enter="activateOverlay"
      @after-leave="finishClose">
      <dialog
        v-if="open"
        ref="host"
        :class="[style.uiOverlay, appearance.uiOverlay]"
        @cancel.prevent="$emit('close')"
        @pointerdown="backdropDown"
        @click="backdropClick">
        <section
          ref="panel"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endPointerDrag"
          @pointercancel="cancelPointerDrag"
          @touchstart.passive="startTouch"
          @touchmove="moveTouch"
          @touchend="endDrag"
          @touchcancel="cancelDrag"
          :class="[
            style.uiDialog,
            appearance.uiDialog,
            wide && style.uiDialogWide,
            dragging && style.isDragging,
          ]"
          :style="{ '--sheet-offset': `${(1 - breakpoint) * 100}%` }">
          <div :class="style.uiSheetHandle">
            <span />
          </div>
          <header :class="[style.uiDialogHeader, appearance.uiDialogHeader]">
            <h2>{{ title }}</h2>
            <Button
              variant="ghost"
              icon-only
              @click="$emit('close')">
              <PhX />
            </Button>
          </header>
          <div
            ref="body"
            @focusin="expandSheet"
            :class="style.uiDialogBody">
            <slot />
          </div>
        </section>
      </dialog>
    </Transition>
  </Teleport>
</template>
<script lang="ts">
import { defineComponent, markRaw } from 'vue'
import { PhX } from '@phosphor-icons/vue'
import style from './ModalBase.module.scss'
import Button from '../Button/ButtonStyle.vue'
import { componentProps } from './Modal.props'
import { createOverlayController } from '@/utils/overlay'
import type { OverlayController } from '@/utils/overlay.types'

export default defineComponent({
  name: 'ModalBase',
  components: { Button, PhX },
  props: componentProps,
  emits: ['close'],
  data() {
    return {
      style,
      overlay: null as OverlayController | null,
      dragStart: 0,
      dragTime: 0,
      breakpoint: this.initialBreakpoint,
      dragOrigin: 1,
      dragPosition: 1,
      panelHeight: 0,
      dragDistance: 0,
      dragging: false,
      trackingTouch: false,
      touchStartX: 0,
      backdropPressed: false,
    }
  },
  computed: {
    stops(): number[] {
      if (!this.breakpoints) {
        if (this.panelHeight > 400) return [0, 0.5, 1]
        return [0, 1]
      }
      const points = this.breakpoints.filter((point) => point >= 0 && point <= 1)
      if (!points.includes(this.initialBreakpoint) || this.initialBreakpoint <= 0) return [0, 1]
      return [...new Set(points)].sort((a, b) => a - b)
    },
    maximum(): number {
      return this.stops[this.stops.length - 1] ?? 1
    },
  },
  watch: {
    open(value: boolean) {
      if (value) this.breakpoint = this.initialBreakpoint
    },
  },
  mounted() {
    this.overlay = markRaw(
      createOverlayController(
        () => this.$refs.panel as HTMLElement,
        () => this.$emit('close'),
        true,
      ),
    )
    if (this.open) this.activateOverlay()
  },
  beforeUnmount() {
    this.overlay?.close()
  },
  methods: {
    activateOverlay() {
      const host = this.$refs.host as HTMLDialogElement | undefined
      if (!host || !this.open || !this.overlay) return
      this.overlay.open()
      if (!host.open) {
        this.breakpoint = this.initialBreakpoint
        if (!this.stops.includes(this.breakpoint) || this.breakpoint <= 0) this.breakpoint = 1
        host.showModal()
      }
    },
    finishClose() {
      if (this.open) return
      this.overlay?.close()
      this.cancelDrag()
    },
    expandSheet() {
      this.breakpoint = this.maximum
    },
    beginDrag(y: number) {
      const panel = this.$refs.panel as HTMLElement
      this.panelHeight = panel.offsetHeight
      this.dragOrigin = this.breakpoint
      const transform = new DOMMatrix(getComputedStyle(panel).transform)
      this.dragPosition = 1 - transform.m42 / this.panelHeight
      this.dragStart = y
      this.dragDistance = 0
      this.dragTime = performance.now()
    },
    updateDrag(y: number) {
      this.dragDistance = y - this.dragStart
      const point = this.dragPosition - this.dragDistance / this.panelHeight
      this.breakpoint = Math.min(this.maximum, Math.max(this.stops[0] ?? 0, point))
    },
    canStartDrag(target: EventTarget | null) {
      if (!window.matchMedia('(max-width: 600px)').matches || !(target instanceof Element))
        return false
      if (target.closest('button, input, select, textarea, a, label, [contenteditable]'))
        return false
      const body = this.$refs.body as HTMLElement | undefined
      return !body || !body.contains(target) || body.scrollTop === 0
    },
    startDrag(event: PointerEvent) {
      if (event.pointerType === 'touch' || event.button !== 0 || !this.canStartDrag(event.target))
        return
      this.beginDrag(event.clientY)
      this.dragging = true
      const panel = event.currentTarget as HTMLElement
      panel.setPointerCapture(event.pointerId)
    },
    moveDrag(event: PointerEvent) {
      if (event.pointerType !== 'touch' && this.dragging) {
        this.updateDrag(event.clientY)
      }
    },
    endPointerDrag(event: PointerEvent) {
      if (event.pointerType !== 'touch') this.endDrag()
    },
    cancelPointerDrag(event: PointerEvent) {
      if (event.pointerType !== 'touch') this.cancelDrag()
    },
    startTouch(event: TouchEvent) {
      this.cancelDrag()
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch || !this.canStartDrag(event.target)) return
      this.trackingTouch = true
      this.touchStartX = touch.clientX
      this.beginDrag(touch.clientY)
    },
    moveTouch(event: TouchEvent) {
      if (!this.trackingTouch) return
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch) {
        this.cancelDrag()
        return
      }
      const offset = touch.clientY - this.dragStart
      const horizontal = Math.abs(touch.clientX - this.touchStartX)
      if (!this.dragging) {
        if (Math.abs(offset) < 6 && horizontal < 6) return
        if ((offset <= 0 && this.dragOrigin >= this.maximum) || horizontal > Math.abs(offset)) {
          this.cancelDrag()
          return
        }
      }
      if (!event.cancelable) {
        this.cancelDrag()
        return
      }
      event.preventDefault()
      this.dragging = true
      this.updateDrag(touch.clientY)
    },
    endDrag() {
      this.trackingTouch = false
      if (!this.dragging) return
      this.dragging = false
      const speed = Math.abs(this.dragDistance) / Math.max(1, performance.now() - this.dragTime)
      let target = this.stops.reduce((nearest, point) => {
        if (Math.abs(point - this.breakpoint) < Math.abs(nearest - this.breakpoint)) return point
        return nearest
      })
      if (target === this.dragOrigin && Math.abs(this.dragDistance) > 35 && speed > 0.5) {
        const direction = Math.sign(this.dragDistance)
        const index = this.stops.indexOf(this.dragOrigin) - direction
        target = this.stops[index] ?? this.dragOrigin
      }
      if (target === 0) this.$emit('close')
      else this.breakpoint = target
    },
    cancelDrag() {
      this.trackingTouch = false
      if (this.dragging) this.breakpoint = this.dragOrigin
      this.dragging = false
    },
    backdropDown(event: PointerEvent) {
      this.backdropPressed = event.target === event.currentTarget
    },
    backdropClick(event: MouseEvent) {
      if (this.backdropPressed && event.target === event.currentTarget) this.$emit('close')
      this.backdropPressed = false
    },
  },
})
</script>
