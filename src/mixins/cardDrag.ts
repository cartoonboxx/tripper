import { defineComponent, markRaw, type CSSProperties } from 'vue'
import style from './cardDrag.module.scss'

export default defineComponent({
  data() {
    return {
      dragStyle: style,
      originalIds: [] as string[],
      saveCardOrder: null as ((ids: string[]) => Promise<void>) | null,
      scrollFrame: 0,
      heldCardId: '',
      draggedCardId: '',
      previewIds: [] as string[],
      heldCard: null as HTMLElement | null,
      pointerId: null as number | null,
      pressTimer: undefined as ReturnType<typeof setTimeout> | undefined,
      pressX: 0,
      pressY: 0,
      dragX: 0,
      dragY: 0,
      dragOffsetX: 0,
      dragOffsetY: 0,
      dragWidth: 0,
      dragHeight: 0,
      suppressClickUntil: 0,
    }
  },
  computed: {
    draggedCardStyle(): CSSProperties {
      return {
        width: `${this.dragWidth}px`,
        height: `${this.dragHeight}px`,
        left: `${this.dragX - this.dragOffsetX}px`,
        top: `${this.dragY - this.dragOffsetY}px`,
      }
    },
  },
  beforeUnmount() {
    this.cancelDrag()
  },
  methods: {
    holdCard(
      event: PointerEvent,
      id: string,
      ids: string[],
      saveOrder: (ids: string[]) => Promise<void>,
    ) {
      if (event.button !== 0 || !event.isPrimary || ids.length < 2) return
      this.cancelDrag()
      this.suppressClickUntil = 0
      this.originalIds = ids
      this.saveCardOrder = saveOrder
      this.heldCardId = id
      this.heldCard = markRaw(event.currentTarget as HTMLElement)
      this.pointerId = event.pointerId
      this.pressX = this.dragX = event.clientX
      this.pressY = this.dragY = event.clientY
      window.addEventListener('pointermove', this.moveDrag, { passive: false })
      window.addEventListener('pointerup', this.finishDrag)
      window.addEventListener('pointercancel', this.cancelDrag)
      window.addEventListener('keydown', this.dragKeydown)
      window.addEventListener('blur', this.cancelDrag)
      this.pressTimer = setTimeout(this.startDrag, 250)
    },
    startDrag() {
      if (!this.heldCard || !this.heldCardId) return
      const rect = this.heldCard.getBoundingClientRect()
      this.dragWidth = rect.width
      this.dragHeight = rect.height
      this.dragOffsetX = this.pressX - rect.left
      this.dragOffsetY = this.pressY - rect.top
      this.previewIds = this.originalIds
      this.draggedCardId = this.heldCardId
      this.suppressClickUntil = Date.now() + 500
      window.getSelection()?.removeAllRanges()
    },
    preventDragScroll(event: TouchEvent) {
      if (this.draggedCardId && event.cancelable) event.preventDefault()
    },
    moveDrag(event: PointerEvent) {
      if (event.pointerId !== this.pointerId) return
      if (!this.draggedCardId) {
        if (Math.hypot(event.clientX - this.pressX, event.clientY - this.pressY) > 8)
          this.cancelDrag()
        return
      }
      event.preventDefault()
      this.dragX = event.clientX
      this.dragY = event.clientY
      this.updateDragOrder()
      if (!this.scrollFrame) this.scrollFrame = requestAnimationFrame(this.scrollDrag)
    },
    scrollDrag() {
      this.scrollFrame = 0
      if (!this.draggedCardId) return
      const before = window.scrollY
      if (this.dragY < 90) window.scrollBy(0, -12)
      else if (this.dragY > window.innerHeight - 90) window.scrollBy(0, 12)
      if (window.scrollY === before) return
      this.updateDragOrder()
      this.scrollFrame = requestAnimationFrame(this.scrollDrag)
    },
    updateDragOrder() {
      const slots = (this.$refs.dragList as HTMLElement).children
      let target = 0
      for (let index = 0; index < slots.length; index++) {
        if (this.previewIds[index] === this.draggedCardId) continue
        const rect = slots[index]!.getBoundingClientRect()
        if (this.dragY > rect.top + rect.height / 2) target++
      }
      if (this.previewIds[target] === this.draggedCardId) return
      const ids = this.previewIds.filter((id) => id !== this.draggedCardId)
      ids.splice(target, 0, this.draggedCardId)
      this.previewIds = ids
    },
    suppressDragClick(event: MouseEvent) {
      if (Date.now() < this.suppressClickUntil) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
    dragKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape') this.cancelDrag()
    },
    cancelDrag() {
      clearTimeout(this.pressTimer)
      cancelAnimationFrame(this.scrollFrame)
      this.scrollFrame = 0
      this.saveCardOrder = null
      this.originalIds = []
      if (this.draggedCardId) this.suppressClickUntil = Date.now() + 500
      this.heldCardId = ''
      this.draggedCardId = ''
      this.heldCard = null
      this.pointerId = null
      this.previewIds = []
      window.removeEventListener('pointermove', this.moveDrag)
      window.removeEventListener('pointerup', this.finishDrag)
      window.removeEventListener('pointercancel', this.cancelDrag)
      window.removeEventListener('keydown', this.dragKeydown)
      window.removeEventListener('blur', this.cancelDrag)
    },
    async finishDrag(event: PointerEvent) {
      if (event.pointerId !== this.pointerId) return
      const ids = [...this.previewIds]
      const saveOrder = this.saveCardOrder
      const changed = ids.some((id, index) => id !== this.originalIds[index])
      this.cancelDrag()
      if (changed && saveOrder) await saveOrder(ids)
    },
  },
})
