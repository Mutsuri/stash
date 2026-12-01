<script setup lang="ts">
import { NotebookPen, Pin, Plus, Search, Settings } from '@lucide/vue'
import NoteEditor from '@/components/NoteEditor.vue'
import { useNotes, type Note } from '@/composables/useNotes'
import { formatDay, formatTime, type StashImage } from '@/composables/useStash'

const emit = defineEmits<{ view: [image: StashImage]; settings: [] }>()
const { notes, current, state, create, open, leave } = useNotes()

const query = ref('')
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return notes.value
  return notes.value.filter((n) => [n.title, n.text, ...n.checks.map((c) => c.text)].join('\n').toLowerCase().includes(q))
})
const groups = computed(() => [
  { name: 'ปักไว้', items: shown.value.filter((n) => n.pinned) },
  { name: 'ล่าสุด', items: shown.value.filter((n) => !n.pinned) },
].filter((g) => g.items.length))

const headline = (n: Note) => n.title.trim() || n.text.trim().split('\n')[0] || n.checks.find((c) => c.text.trim())?.text || (n.images.length ? 'รูป' : 'โน๊ตใหม่')
function preview(n: Note) {
  const body = n.title.trim() ? n.text.trim() : n.text.trim().split('\n').slice(1).join(' ').trim()
  if (body) return body.replace(/\s+/g, ' ')
  if (n.checks.length) return `ทำแล้ว ${n.checks.filter((c) => c.done).length} จาก ${n.checks.length}`
  return n.images.length ? `${n.images.length} รูป` : 'ไม่มีข้อความเพิ่มเติม'
}
const when = (n: Note) => {
  const day = formatDay(n.updatedAt)
  return day === 'วันนี้' ? formatTime(n.updatedAt) : day
}
function add() {
  query.value = ''
  open(create())
}
onBeforeUnmount(leave)
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 gap-2 md:gap-3">
    <section class="flex w-full shrink-0 flex-col overflow-hidden rounded-[24px] bg-card md:w-80" :class="current && 'max-md:hidden'" aria-label="รายการโน๊ต">
      <header class="flex items-center justify-between px-4 pt-3">
        <h1 class="text-[22px] font-bold">โน๊ต</h1>
        <div class="flex">
          <Button variant="ghost" size="icon-lg" class="rounded-full text-link md:hidden" aria-label="ตั้งค่า" @click="emit('settings')"><Settings class="size-5.5" /></Button>
          <Button variant="ghost" size="icon-lg" class="rounded-full text-link" aria-label="โน๊ตใหม่" @click="add"><Plus class="size-6" /></Button>
        </div>
      </header>
      <label class="mx-3 mb-2 mt-1 flex h-9 items-center gap-2 rounded-[10px] bg-secondary px-2.5 focus-within:ring-2 focus-within:ring-ring">
        <Search class="size-4 shrink-0 text-muted-foreground" />
        <input v-model="query" type="search" class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground md:text-[15px]" placeholder="ค้นในโน๊ต" aria-label="ค้นในโน๊ต">
      </label>

      <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <template v-for="g in groups" :key="g.name">
          <h2 class="px-2 pb-1 pt-3 text-[13px] text-muted-foreground">{{ g.name }}</h2>
          <button
            v-for="n in g.items" :key="n.id"
            class="mb-1 flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            :class="state.openId === n.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'"
            :aria-current="state.openId === n.id ? 'true' : undefined"
            @click="open(n.id)"
          >
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5"><Pin v-if="n.pinned" class="size-3.5 shrink-0 fill-current" :class="state.openId !== n.id && 'text-[#e8800a]'" aria-label="ปักไว้" /><span class="truncate text-[16px] font-semibold">{{ headline(n) }}</span></span>
              <span class="block truncate text-[13px] leading-5" :class="state.openId === n.id ? 'text-primary-foreground/85' : 'text-muted-foreground'"><span class="tabular-nums">{{ when(n) }}</span>&ensp;{{ preview(n) }}</span>
            </span>
            <StashImg v-if="n.images[0]" :key="n.images[0].file" :image="n.images[0]" class="size-11 min-h-0! rounded-[10px] object-cover" />
          </button>
        </template>
        <p v-if="!shown.length" class="px-3 py-10 text-center text-[15px] text-muted-foreground">{{ query ? 'ไม่เจอ ลองคำที่สั้นลง' : 'ยังไม่มีโน๊ต กด + เพื่อเริ่มเขียน' }}</p>
      </div>
    </section>

    <section class="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-card" :class="!current && 'max-md:hidden'" aria-label="หน้าเขียนโน๊ต">
      <NoteEditor v-if="current" :key="current.id" :note="current" @view="emit('view', $event)" />
      <div v-else class="grid flex-1 place-items-center p-8 text-center text-muted-foreground">
        <div><NotebookPen class="mx-auto mb-3 size-10" :stroke-width="1.6" /><p>เลือกโน๊ตทางซ้าย หรือเขียนใหม่</p></div>
      </div>
    </section>
  </div>
</template>
