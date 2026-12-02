<script setup lang="ts">
import { BookOpen, Clapperboard, Image, KeyRound, Link, NotebookPen, RotateCcw, Settings, Text, Trash2, X } from '@lucide/vue'
import { useNotes, type Note } from '@/composables/useNotes'
import { useSecrets } from '@/composables/useSecrets'
import { useShelf } from '@/composables/useShelf'
import { daysLeft, formatDay, TRASH_DAYS, type StashImage, type StashItem } from '@/composables/useStash'

const emit = defineEmits<{ view: [image: StashImage]; settings: [] }>()
const stash = useStash()
const notes = useNotes()
const shelf = useShelf()
const secrets = useSecrets()
const { show } = useToast()

interface Row {
  id: string
  icon: typeof Text
  title: string
  from: string
  image?: StashImage
  deletedAt: number
  restore: () => unknown
  destroy: () => Promise<void>
}

const msgTitle = (x: StashItem) => x.text.trim().split('\n')[0] || (x.images?.length ? `รูป ${x.images.length} รูป` : 'ข้อความ')
const noteTitle = (n: Note) => n.title.trim() || n.text.trim().split('\n')[0] || n.checks.find((c) => c.text.trim())?.text || (n.images.length ? 'โน๊ตรูป' : 'โน๊ตเปล่า')
const shelves = { books: 'ชั้นหนังสือ', anime: 'ชั้นอนิเมะ' }

const rows = computed<Row[]>(() => [
  ...stash.trash.value.map((x) => ({
    id: x.id, icon: x.images?.length ? Image : x.kind === 'link' ? Link : Text, title: msgTitle(x), from: `แชท · ${stash.roomName(x.room)}`, image: x.images?.[0], deletedAt: x.deletedAt!,
    restore: () => stash.restore(x.id), destroy: () => stash.destroy([x.id]),
  })),
  ...notes.trash.value.map((n) => ({
    id: n.id, icon: NotebookPen, title: noteTitle(n), from: 'โน๊ต', image: n.images[0], deletedAt: n.deletedAt!,
    restore: () => notes.restore(n.id), destroy: () => notes.destroy([n.id]),
  })),
  ...shelf.trash.value.map((t) => ({
    id: t.id, icon: t.shelf === 'books' ? BookOpen : Clapperboard, title: t.name, from: shelves[t.shelf], image: t.cover, deletedAt: t.deletedAt!,
    restore: () => shelf.restore(t.id), destroy: () => shelf.destroy([t.id]),
  })),
  ...secrets.state.trash.map((x) => ({
    id: x.id, icon: KeyRound, title: x.name || 'รหัสไม่มีชื่อ', from: 'ตู้รหัส', deletedAt: x.deletedAt,
    restore: () => secrets.restore(x.id), destroy: () => secrets.destroy([x.id]),
  })),
].sort((a, b) => b.deletedAt - a.deletedAt))

async function restore(r: Row) {
  try {
    await r.restore()
    show(`กู้คืน "${r.title}" แล้ว`)
  } catch (err) {
    show(err instanceof Error ? err.message : 'กู้คืนไม่ได้')
  }
}

// ลบถาวรต้องยืนยันก่อน
const confirm = ref<{ text: string; run: () => Promise<unknown> } | null>(null)
const busy = ref(false)
function askDestroy(r: Row) {
  confirm.value = { text: `ลบ "${r.title}" ถาวร กู้คืนไม่ได้อีก`, run: r.destroy }
}
function askEmpty() {
  const n = rows.value.length + (secrets.state.open ? 0 : secrets.trashIds().length)
  confirm.value = {
    text: `ลบของในถังขยะทั้งหมด ${n} รายการถาวร กู้คืนไม่ได้อีก`,
    run: () => Promise.all([
      stash.destroy(stash.trash.value.map((x) => x.id)),
      notes.destroy(notes.trash.value.map((x) => x.id)),
      shelf.destroy(shelf.trash.value.map((x) => x.id)),
      secrets.destroy(secrets.trashIds()),
    ]),
  }
}
async function runConfirm() {
  const c = confirm.value
  if (!c || busy.value) return
  busy.value = true
  try {
    await c.run()
    confirm.value = null
    show('ลบถาวรแล้ว')
  } catch (err) {
    show(err instanceof Error ? err.message : 'ลบไม่ได้')
  } finally {
    busy.value = false
  }
}
const lockedSecrets = computed(() => !secrets.state.open && secrets.state.hasLock)
const empty = computed(() => !rows.value.length && !(lockedSecrets.value && secrets.trashIds().length))
const left = (r: Row) => {
  const d = daysLeft(r.deletedAt)
  return d <= 1 ? 'ลบทิ้งภายในวันนี้' : `ลบทิ้งในอีก ${d} วัน`
}
</script>

<template>
  <section class="view flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden panel" aria-label="ถังขยะ">
    <header class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 pt-4 md:px-6 md:pt-5">
      <div class="min-w-0 flex-1">
        <h1 class="text-[22px] font-bold">ถังขยะ</h1>
        <p class="text-[14px] text-muted-foreground">ของที่ลบจะอยู่ที่นี่ {{ TRASH_DAYS }} วัน แล้วลบทิ้งเอง</p>
      </div>
      <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" aria-label="ตั้งค่า" @click="emit('settings')"><Settings class="size-5.5" /></Button>
      <Button v-if="!empty" variant="secondary" class="h-10 rounded-xl text-destructive" @click="askEmpty"><Trash2 class="size-4.5" />ล้างถังขยะ</Button>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-4 md:px-5">
      <p v-if="lockedSecrets" class="mx-1 mb-2 flex items-center gap-2 rounded-[14px] bg-secondary px-3 py-2.5 text-[14px] text-muted-foreground">
        <KeyRound class="size-4 shrink-0" />รหัสที่ลบจะเห็นที่นี่หลังเปิดตู้รหัส
      </p>
      <ul class="max-w-3xl space-y-1">
        <li v-for="r in rows" :key="r.id" class="flex items-center gap-3 rounded-[16px] px-2 py-2 transition-colors hover:bg-secondary md:px-3">
          <button v-if="r.image" class="shrink-0 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="`ดูรูป ${r.image.name}`" @click="emit('view', r.image)">
            <StashImg :key="r.image.file" :image="r.image" class="size-12 min-h-0! rounded-[12px] object-cover" />
          </button>
          <span v-else class="grid size-12 shrink-0 place-items-center rounded-[12px] bg-primary/18 text-link"><component :is="r.icon" class="size-5" :stroke-width="1.9" /></span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[16px] font-medium">{{ r.title }}</span>
            <span class="block truncate text-[13px] text-muted-foreground">{{ r.from }} · ลบ{{ formatDay(r.deletedAt) }} · <span :class="daysLeft(r.deletedAt) <= 3 && 'text-destructive'">{{ left(r) }}</span></span>
          </span>
          <Button variant="secondary" size="sm" class="rounded-xl" @click="restore(r)"><RotateCcw />กู้คืน</Button>
          <Button variant="ghost" size="icon" class="rounded-xl text-muted-foreground hover:text-destructive" :aria-label="`ลบ ${r.title} ถาวร`" @click="askDestroy(r)"><X class="size-4.5" /></Button>
        </li>
      </ul>
      <div v-if="empty" class="grid h-full place-items-center px-6 py-16 text-center text-muted-foreground">
        <div><StashMark class="mx-auto mb-4 size-20" /><p>ถังขยะว่าง</p><p class="text-[14px]">ของที่ลบจากแชท โน๊ต ชั้น และตู้รหัส จะมาอยู่ที่นี่ก่อน</p></div>
      </div>
    </div>

    <Dialog :open="Boolean(confirm)" @update:open="(o) => { if (!o) confirm = null }">
      <DialogContent class="gap-4 bg-card p-5 sm:max-w-sm">
        <DialogTitle class="text-[17px]">ลบถาวร?</DialogTitle>
        <DialogDescription class="text-[15px] leading-6">{{ confirm?.text }}</DialogDescription>
        <div class="flex gap-2">
          <Button variant="secondary" class="flex-1 rounded-xl" @click="confirm = null">ยกเลิก</Button>
          <Button variant="destructive" class="flex-1 rounded-xl" :disabled="busy" @click="runConfirm">ลบถาวร</Button>
        </div>
      </DialogContent>
    </Dialog>
  </section>
</template>
