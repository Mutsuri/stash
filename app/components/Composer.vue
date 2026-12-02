<script setup lang="ts">
import { ArrowUp, ImagePlus, X } from '@lucide/vue'
import { formatBytes, isMoving, type StashImage } from '@/composables/useStash'
import { MAX_ORIGINAL, storeImage, type Draft } from '@/composables/useImages'

const emit = defineEmits<{ sent: [] }>()
const { add, state, roomItems } = useStash()
const { show } = useToast()

const text = ref('')
const drafts = ref<Draft[]>([])
const busy = ref(false)
const picker = ref<HTMLInputElement>()
const area = ref<HTMLTextAreaElement>()

const canSend = computed(() => !busy.value && Boolean(text.value.trim() || drafts.value.length))
const totalBytes = computed(() => drafts.value.reduce((n, d) => n + d.file.size, 0))

function addFiles(files: Iterable<File>) {
  const images = [...files].filter((f) => f.type.startsWith('image/'))
  if (!images.length) return
  for (const file of images) {
    if (file.size > MAX_ORIGINAL) show(`${file.name} ใหญ่เกิน 20 MB`)
    else drafts.value.push({ file, src: URL.createObjectURL(file) })
  }
}
function dropDraft(i: number) {
  const [d] = drafts.value.splice(i, 1)
  if (d) URL.revokeObjectURL(d.src)
}
function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  addFiles(el.files ?? [])
  el.value = ''
}
function onPaste(e: ClipboardEvent) {
  const files = [...(e.clipboardData?.files ?? [])]
  if (files.length) {
    e.preventDefault()
    addFiles(files)
  }
}
function onKey(e: KeyboardEvent) {
  // ช่องว่างแล้วกดลูกศรขึ้น = แก้ข้อความล่าสุด
  if (e.key === 'ArrowUp' && !text.value && !drafts.value.length && !e.isComposing) {
    const last = roomItems.value.at(-1)
    if (last) {
      e.preventDefault()
      state.editing = last.id
    }
    return
  }
  // จอสัมผัสให้ Enter ขึ้นบรรทัดใหม่
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || matchMedia('(pointer: coarse)').matches) return
  e.preventDefault()
  send()
}
async function send() {
  if (!canSend.value) return
  busy.value = true
  try {
    const images: StashImage[] = []
    for (const { file } of drafts.value) images.push(await storeImage(file))
    const still = images.filter((i) => !isMoving(i))
    const moving = images.filter(isMoving)
    // ส่งปนกันให้แยกเป็นคนละข้อความ คำบรรยายอยู่กับชุดแรก
    const groups = still.length && moving.length ? [still, moving] : [images]
    for (const [i, g] of groups.entries()) await add({ text: i ? '' : text.value.trim(), images: g.length ? g : undefined })
    drafts.value.forEach((d) => URL.revokeObjectURL(d.src))
    drafts.value = []
    text.value = ''
    emit('sent')
  } catch {
    if (drafts.value.length) show('เก็บรูปนี้ไม่ได้')
  } finally {
    busy.value = false
    nextTick(() => area.value?.focus())
  }
}

defineExpose({ addFiles })
</script>

<template>
  <form class="panel shrink-0 p-1.5 transition-colors focus-within:border-muted-foreground/60" @submit.prevent="send">
    <div class="flex items-end gap-1">
      <button type="button" class="grid size-11 shrink-0 place-items-center rounded-2xl text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:opacity-60" aria-label="เลือกรูป" @click="picker?.click()"><ImagePlus class="size-5.5" /></button>

      <div class="min-w-0 flex-1">
        <div v-if="drafts.length" class="border-b p-2.5">
          <div class="flex gap-2 overflow-x-auto pb-2.5">
            <div v-for="(d, i) in drafts" :key="d.src" class="relative shrink-0">
              <img :src="d.src" :alt="d.file.name" class="size-20 rounded-[14px] object-cover">
              <button type="button" class="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white" :aria-label="`เอา ${d.file.name} ออก`" @click="dropDraft(i)"><X class="size-3.5" /></button>
            </div>
          </div>
          <p class="text-[13px] text-muted-foreground">{{ drafts.length }} รูป · {{ formatBytes(totalBytes) }}</p>
        </div>

        <div class="flex items-end">
          <textarea
            ref="area" v-model="text" rows="1"
            class="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-[16px] leading-6 outline-none placeholder:text-muted-foreground"
            placeholder="พิมพ์ วางลิงก์ หรือวางรูป"
            aria-label="ข้อความที่จะฝาก"
            @keydown="onKey" @paste="onPaste"
          />
          <button type="submit" class="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:opacity-60 disabled:bg-secondary disabled:text-muted-foreground" :disabled="!canSend" aria-label="ฝาก"><ArrowUp class="size-5" :stroke-width="2.6" /></button>
        </div>
      </div>
      <input ref="picker" type="file" accept="image/*" multiple class="hidden" @change="onPick">
    </div>
  </form>
</template>
