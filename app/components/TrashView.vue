<script setup lang="ts">
import { BookOpen, Clapperboard, Clock, Image, KeyRound, LayoutGrid, Link, MessageSquare, NotebookPen, RotateCcw, Settings, Text, Trash2, X } from '@lucide/vue'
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

type Source = 'chat' | 'notes' | 'shelf' | 'vault'
interface Row {
  id: string
  source: Source
  icon: typeof Text
  /** บรรทัดรองใต้ชื่อ */
  preview: string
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
const rest = (text: string) => text.trim().split('\n').slice(1).join(' ').replace(/\s+/g, ' ').trim()
function msgPreview(x: StashItem) {
  const more = rest(x.text)
  if (more) return more
  if (x.images?.length && x.text.trim()) return `รูป ${x.images.length} รูป`
  return ''
}
function notePreview(n: Note) {
  const body = n.title.trim() ? n.text.trim().replace(/\s+/g, ' ') : rest(n.text)
  if (body) return body
  if (n.checks.length) return `รายการ ${n.checks.length} ข้อ`
  return ''
}

const rows = computed<Row[]>(() => [
  ...stash.trash.value.map((x) => ({
    id: x.id, source: 'chat' as const, icon: x.images?.length ? Image : x.kind === 'link' ? Link : Text, title: msgTitle(x), preview: msgPreview(x), from: `แชท · ${stash.roomName(x.room)}`, image: x.images?.[0], deletedAt: x.deletedAt!,
    restore: () => stash.restore(x.id), destroy: () => stash.destroy([x.id]),
  })),
  ...notes.trash.value.map((n) => ({
    id: n.id, source: 'notes' as const, icon: NotebookPen, title: noteTitle(n), preview: notePreview(n), from: 'โน๊ต', image: n.images[0], deletedAt: n.deletedAt!,
    restore: () => notes.restore(n.id), destroy: () => notes.destroy([n.id]),
  })),
  ...shelf.trash.value.map((t) => ({
    id: t.id, source: 'shelf' as const, icon: t.shelf === 'books' ? BookOpen : Clapperboard, title: t.name, preview: t.info?.replace(/\s+/g, ' ') ?? '', from: shelves[t.shelf], image: t.cover, deletedAt: t.deletedAt!,
    restore: () => shelf.restore(t.id), destroy: () => shelf.destroy([t.id]),
  })),
  ...secrets.state.trash.map((x) => ({
    id: x.id, source: 'vault' as const, icon: KeyRound, title: x.name || 'รหัสไม่มีชื่อ', preview: '', from: 'ตู้รหัส', deletedAt: x.deletedAt,
    restore: () => secrets.restore(x.id), destroy: () => secrets.destroy([x.id]),
  })),
].sort((a, b) => b.deletedAt - a.deletedAt))

// กรองตามที่มา และจัดกลุ่มตามวันที่ลบ
const source = ref<Source | 'all'>('all')
const sources = computed(() => ([
  { id: 'all', name: 'ทั้งหมด', icon: LayoutGrid },
  { id: 'chat', name: 'แชท', icon: MessageSquare },
  { id: 'notes', name: 'โน๊ต', icon: NotebookPen },
  { id: 'shelf', name: 'ชั้น', icon: BookOpen },
  { id: 'vault', name: 'ตู้รหัส', icon: KeyRound },
] as const).map((f) => ({ ...f, count: f.id === 'all' ? rows.value.length : rows.value.filter((r) => r.source === f.id).length }))
  .filter((f) => f.id === 'all' || f.count))
watch(sources, (list) => {
  if (!list.some((f) => f.id === source.value)) source.value = 'all'
})
const days = computed(() => {
  const out: { label: string; rows: Row[] }[] = []
  for (const r of rows.value) {
    if (source.value !== 'all' && r.source !== source.value) continue
    const label = formatDay(r.deletedAt)
    if (out.at(-1)?.label !== label) out.push({ label, rows: [] })
    out.at(-1)!.rows.push(r)
  }
  return out
})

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
const asking = ref(false)
const busy = ref(false)
function ask(c: { text: string; run: () => Promise<unknown> }) {
  confirm.value = c
  asking.value = true
}
function askDestroy(r: Row) {
  ask({ text: `ลบ "${r.title}" ถาวร กู้คืนไม่ได้อีก`, run: r.destroy })
}
function askEmpty() {
  const n = rows.value.length + (secrets.state.open ? 0 : secrets.trashIds().length)
  ask({
    text: `ลบของในถังขยะทั้งหมด ${n} รายการถาวร กู้คืนไม่ได้อีก`,
    run: () => Promise.all([
      stash.destroy(stash.trash.value.map((x) => x.id)),
      notes.destroy(notes.trash.value.map((x) => x.id)),
      shelf.destroy(shelf.trash.value.map((x) => x.id)),
      secrets.destroy(secrets.trashIds()),
    ]),
  })
}
async function runConfirm() {
  const c = confirm.value
  if (!c || !asking.value || busy.value) return
  busy.value = true
  try {
    asking.value = false
    await c.run()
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
  return d <= 1 ? 'วันนี้' : `อีก ${d} วัน`
}
/** สีตามเวลาที่เหลือ */
const urgency = (r: Row) => {
  const d = daysLeft(r.deletedAt)
  return d <= 3 ? 'text-destructive' : d <= 7 ? 'text-link' : 'text-muted-foreground'
}
const bar = (r: Row) => {
  const d = daysLeft(r.deletedAt)
  return d <= 3 ? 'bg-destructive' : d <= 7 ? 'bg-primary' : 'bg-muted-foreground/40'
}
</script>

<template>
  <section class="view flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden panel" aria-label="ถังขยะ">
    <header class="bar shrink-0 border-b border-border/70">
      <div class="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 md:h-16 md:flex-nowrap md:px-4 md:py-0">
        <RoomIcon id="trash" class="hidden md:grid" />
        <div class="min-w-0 flex-1">
          <h1 class="flex items-baseline gap-2 text-[20px] font-bold md:text-[18px]">ถังขยะ<span v-if="rows.length" class="text-[14px] font-normal tabular-nums text-muted-foreground">{{ rows.length }} รายการ</span></h1>
          <p class="text-[13px] text-muted-foreground md:hidden">เก็บไว้ {{ TRASH_DAYS }} วัน แล้วลบทิ้งเอง</p>
        </div>
        <div v-if="sources.length > 2" class="order-last -mx-1 flex w-[calc(100%+0.5rem)] gap-1 overflow-x-auto text-[14px] md:order-none md:mx-0 md:w-auto" role="group" aria-label="กรองตามที่มา">
          <button
            v-for="f in sources" :key="f.id"
            class="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            :class="source === f.id ? 'bg-accent font-semibold text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'"
            :aria-pressed="source === f.id" @click="source = f.id"
          ><component :is="f.icon" class="hidden size-4 xl:block" />{{ f.name }}<span class="text-[12px] font-normal tabular-nums text-muted-foreground">{{ f.count }}</span></button>
        </div>
        <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" aria-label="ตั้งค่า" @click="emit('settings')"><Settings class="size-5.5" /></Button>
        <Button v-if="!empty" variant="secondary" class="h-10 rounded-xl text-destructive md:ml-1" @click="askEmpty"><Trash2 class="size-4.5" />ล้างถังขยะ</Button>
      </div>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-6 md:px-4">
      <div class="max-w-5xl">
        <p class="mx-1 mt-3 hidden items-center gap-2.5 rounded-[14px] bg-secondary px-4 py-3 text-[14px] text-muted-foreground md:flex">
          <Clock class="size-4.5 shrink-0" />ของที่ลบจะอยู่ที่นี่ {{ TRASH_DAYS }} วัน กู้คืนได้ตลอด พอครบกำหนดจะลบทิ้งเองแบบกู้ไม่ได้
        </p>
        <p v-if="lockedSecrets" class="mx-1 mt-2 flex items-center gap-2.5 rounded-[14px] bg-secondary px-4 py-3 text-[14px] text-muted-foreground">
          <KeyRound class="size-4.5 shrink-0" />รหัสที่ลบจะเห็นที่นี่หลังเปิดตู้รหัส
        </p>

        <section v-for="d in days" :key="d.label">
          <h2 class="flex items-center gap-3 px-3 pb-1.5 pt-5 text-[13px] font-medium text-muted-foreground">
            ลบ{{ d.label }}<span class="h-px flex-1 bg-border/70" />
          </h2>
          <TransitionGroup tag="ul" class="relative" leave-active-class="absolute inset-x-0 transition-all duration-200" leave-to-class="opacity-0 -translate-x-3" move-class="transition-transform duration-200">
            <li
              v-for="r in d.rows" :key="r.id"
              class="group flex items-center gap-3 rounded-[16px] px-2 py-2 transition-colors hover:bg-secondary md:px-3 md:py-2.5 lg:grid lg:grid-cols-[minmax(0,1fr)_9rem_8.5rem_auto] lg:gap-4"
            >
              <div class="flex min-w-0 flex-1 items-center gap-3">
                <button v-if="r.image" class="shrink-0 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="`ดูรูป ${r.image.name}`" @click="emit('view', r.image)">
                  <StashImg :key="r.image.file" :image="r.image" class="size-12 min-h-0! rounded-[12px] object-cover" />
                </button>
                <span v-else class="grid size-12 shrink-0 place-items-center rounded-[12px] bg-primary/18 text-link"><component :is="r.icon" class="size-5" :stroke-width="1.9" /></span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[16px] font-medium leading-6">{{ r.title }}</span>
                  <span v-if="r.preview" class="hidden truncate text-[13px] leading-5 text-muted-foreground lg:block">{{ r.preview }}</span>
                  <span class="block truncate text-[13px] leading-5 text-muted-foreground lg:hidden">{{ r.from }} · <span :class="urgency(r)">ลบทิ้ง{{ left(r) }}</span></span>
                </span>
              </div>
              <span class="hidden min-w-0 items-center gap-2 text-[14px] text-muted-foreground lg:flex">
                <span class="truncate rounded-full bg-secondary px-2.5 py-1 group-hover:bg-card">{{ r.from }}</span>
              </span>
              <span class="hidden lg:block" :title="`ลบทิ้งเอง${left(r) === 'วันนี้' ? 'ภายในวันนี้' : 'ใน' + left(r)}`">
                <span class="block text-[13px] tabular-nums" :class="urgency(r)">ลบทิ้ง{{ left(r) }}</span>
                <span class="mt-1 block h-1 w-24 overflow-hidden rounded-full bg-border/70"><span class="block h-full rounded-full" :class="bar(r)" :style="{ width: `${(daysLeft(r.deletedAt) / TRASH_DAYS) * 100}%` }" /></span>
              </span>
              <span class="flex shrink-0 items-center gap-1 lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                <Button variant="secondary" size="sm" class="rounded-xl max-sm:size-9 max-sm:px-0 lg:bg-card" :aria-label="`กู้คืน ${r.title}`" @click="restore(r)"><RotateCcw /><span class="max-sm:hidden">กู้คืน</span></Button>
                <Button variant="ghost" size="icon" class="shrink-0 rounded-xl text-muted-foreground hover:text-destructive" :aria-label="`ลบ ${r.title} ถาวร`" @click="askDestroy(r)"><X class="size-4.5" /></Button>
              </span>
            </li>
          </TransitionGroup>
        </section>
      </div>

      <div v-if="empty" class="grid h-full place-items-center px-6 py-16 text-center text-muted-foreground">
        <div>
          <span class="mx-auto mb-4 grid size-20 place-items-center rounded-[24px] bg-secondary"><Trash2 class="size-9" :stroke-width="1.6" /></span>
          <p class="text-[17px] font-semibold text-foreground">ถังขยะว่าง</p>
          <p class="mt-1 text-[14px]">ของที่ลบจากแชท โน๊ต ชั้น และตู้รหัส จะมาพักที่นี่ {{ TRASH_DAYS }} วันก่อน</p>
        </div>
      </div>
    </div>

    <Dialog v-model:open="asking">
      <DialogContent class="gap-4 bg-card p-5 sm:max-w-sm">
        <DialogTitle class="text-[17px]">ลบถาวร?</DialogTitle>
        <DialogDescription class="text-[15px] leading-6">{{ confirm?.text }}</DialogDescription>
        <div class="flex gap-2">
          <Button variant="secondary" class="flex-1 rounded-xl" @click="asking = false">ยกเลิก</Button>
          <Button variant="destructive" class="flex-1 rounded-xl" :disabled="busy" @click="runConfirm">ลบถาวร</Button>
        </div>
      </DialogContent>
    </Dialog>
  </section>
</template>
