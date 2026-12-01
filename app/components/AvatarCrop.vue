<script setup lang="ts">
// ลากเพื่อเลื่อน ล้อเมาส์ บีบสองนิ้ว หรือแถบเลื่อนเพื่อซูม
import { ZoomIn, ZoomOut } from '@lucide/vue'
import { clampView, cropOf, MAX_ZOOM, scaleOf, startView, zoomAt, type Crop, type View } from '@/lib/crop'

defineProps<{ src: string }>()
const emit = defineEmits<{ change: [crop: Crop]; fail: [] }>()

const BOX = 256
const view = ref<View | null>(null)
const frame = ref<HTMLElement>()
const pointers = new Map<number, { x: number; y: number }>()

function put(v: View) {
  view.value = v
  emit('change', cropOf(v))
}
function onLoad(e: Event) {
  const img = e.target as HTMLImageElement
  if (!img.naturalWidth || !img.naturalHeight) return emit('fail')
  put(startView(img.naturalWidth, img.naturalHeight, BOX))
}
const style = computed(() => {
  const v = view.value
  if (!v) return { opacity: 0 }
  const s = scaleOf(v)
  return { width: `${v.w * s}px`, height: `${v.h * s}px`, transform: `translate(${v.x}px, ${v.y}px)` }
})

function local(e: PointerEvent | WheelEvent) {
  const r = frame.value!.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * BOX, y: ((e.clientY - r.top) / r.height) * BOX }
}
function onDown(e: PointerEvent) {
  if (e.button > 0) return
  try {
    frame.value?.setPointerCapture(e.pointerId)
  } catch {}
  pointers.set(e.pointerId, local(e))
}
function onMove(e: PointerEvent) {
  const before = pointers.get(e.pointerId)
  const v = view.value
  if (!before || !v) return
  const now = local(e)
  const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1]
  pointers.set(e.pointerId, now)
  if (!other) return put(clampView({ ...v, x: v.x + now.x - before.x, y: v.y + now.y - before.y }))
  // สองนิ้ว: ซูมตามระยะห่าง และเลื่อนตามจุดกึ่งกลาง
  const was = Math.hypot(before.x - other.x, before.y - other.y)
  const is = Math.hypot(now.x - other.x, now.y - other.y)
  const moved = { ...v, x: v.x + (now.x - before.x) / 2, y: v.y + (now.y - before.y) / 2 }
  put(zoomAt(moved, was > 0 ? (v.zoom * is) / was : v.zoom, (now.x + other.x) / 2, (now.y + other.y) / 2))
}
const onUp = (e: PointerEvent) => pointers.delete(e.pointerId)
function onWheel(e: WheelEvent) {
  const v = view.value
  if (!v) return
  const p = local(e)
  put(zoomAt(v, v.zoom * Math.exp(-e.deltaY * 0.0015), p.x, p.y))
}
function setZoom(z: number) {
  if (view.value) put(zoomAt(view.value, z, BOX / 2, BOX / 2))
}
function onKey(e: KeyboardEvent) {
  const v = view.value
  const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]
  if (!v || !step) return
  e.preventDefault()
  put(clampView({ ...v, x: v.x + step[0]!, y: v.y + step[1]! }))
}
</script>

<template>
  <div class="flex flex-col items-center">
    <div
      ref="frame" tabindex="0" role="group" aria-label="ลากเพื่อเลื่อนรูป ใช้ปุ่มลูกศรได้"
      class="relative size-64 cursor-grab touch-none select-none overflow-hidden rounded-[24px] bg-secondary outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @lostpointercapture="onUp" @wheel.prevent="onWheel" @keydown="onKey"
    >
      <img :src="src" alt="" draggable="false" class="absolute left-0 top-0 max-w-none origin-top-left" :style="style" @load="onLoad" @error="emit('fail')">
      <span class="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.5)] ring-2 ring-white/80" aria-hidden="true" />
    </div>
    <div class="mt-3 flex w-64 items-center gap-2 text-muted-foreground">
      <ZoomOut class="size-5 shrink-0" />
      <input type="range" min="1" :max="MAX_ZOOM" step="0.01" :value="view?.zoom ?? 1" class="min-w-0 flex-1 accent-(--primary)" aria-label="ซูมรูป" @input="setZoom(Number(($event.target as HTMLInputElement).value))">
      <ZoomIn class="size-5 shrink-0" />
    </div>
  </div>
</template>
