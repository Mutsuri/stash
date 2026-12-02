<script setup lang="ts">
import { Check, ChevronDown, ImageDown, LoaderCircle, Moon, Pin, Search, Settings, Sun } from '@lucide/vue'
import ProfileDialog from '@/components/ProfileDialog.vue'
import ShelfView from '@/components/ShelfView.vue'
import { shrink } from '@/composables/useImages'
import { useShelf, type Title } from '@/composables/useShelf'
import VaultView from '@/components/VaultView.vue'
import TrashView from '@/components/TrashView.vue'
import { useSecrets } from '@/composables/useSecrets'
import NotesView from '@/components/NotesView.vue'
import { useNotes } from '@/composables/useNotes'
import FilterBar from '@/components/FilterBar.vue'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useEventListener, useMediaQuery, useResizeObserver } from '@vueuse/core'
import { formatBytes, formatDay, isMoving, matches, type Filter, type StashImage, type StashItem } from '@/composables/useStash'

const { state, currentRoom, roomItems, pins, openRoom, countOf, purgeOld } = useStash()
const toast = useToast()
const notes = useNotes()
const shelf = useShelf()
const { dark, toggle } = useTheme()
// จอเล็กใช้แผ่นเลื่อนขึ้นแทนป๊อปอัป
const wide = useMediaQuery('(min-width: 768px)')

const searchOpen = ref(false)
const settingsOpen = ref(false)
const pinsOpen = ref(false)
const viewing = ref<StashImage | null>(null)
const viewSrc = ref('')
/** รูปย่อ ทำไว้ล่วงหน้าตอนเปิดดู ปุ่มจะได้บอกขนาดได้ (null = ย่อแล้วไม่เล็กลง หรือย่อไม่ได้) */
const small = ref<{ url: string; bytes: number } | null>(null)
const shrinking = ref(false)
const canShrink = computed(() => Boolean(viewing.value?.original && !isMoving(viewing.value)))
watch(viewing, () => {
  viewSrc.value = ''
  shrinking.value = false
  if (small.value) URL.revokeObjectURL(small.value.url)
  small.value = null
})
/** ย่อในเครื่อง ไฟล์ที่เก็บไว้ไม่เปลี่ยน */
watch(viewSrc, async (src) => {
  const img = viewing.value
  if (!src || !img || !canShrink.value) return
  shrinking.value = true
  try {
    const full = await (await fetch(src)).blob()
    const out = await shrink(full)
    // เล็กลงไม่ถึง 10% ไม่ต้องมีปุ่ม
    if (viewing.value !== img || out.size > full.size * 0.9) return
    small.value = { url: URL.createObjectURL(out), bytes: out.size }
  } catch {
    // ชนิดที่เบราว์เซอร์ย่อไม่ได้ ซ่อนปุ่มไป
  } finally {
    if (viewing.value === img) shrinking.value = false
  }
})
const smallName = computed(() => `${viewing.value?.name.replace(/\.[^.]+$/, '') ?? 'รูป'}-ย่อ.jpg`)
const filter = ref<Filter>('all')
const feed = ref<HTMLElement>()
const content = ref<HTMLElement>()
const composer = ref<{ addFiles: (files: Iterable<File>) => void }>()
const dragging = ref(false)

watch(wide, () => (pinsOpen.value = false))

const shelves = { books: 'ชั้นหนังสือ', anime: 'ชั้นอนิเมะ' }
const shelfView = computed(() => (state.view === 'books' || state.view === 'anime' ? state.view : null))

const days = computed(() => {
  const out: { label: string; items: StashItem[] }[] = []
  for (const x of roomItems.value) {
    if (!matches(x, filter.value)) continue
    const label = formatDay(x.at)
    if (out.at(-1)?.label !== label) out.push({ label, items: [] })
    out.at(-1)!.items.push(x)
  }
  return out
})

/** ฝากต่อกันภายใน 7 นาทีรวมเป็นกลุ่มเดียว */
function startsGroup(items: StashItem[], i: number) {
  return i === 0 || items[i]!.at - items[i - 1]!.at > 7 * 60_000
}

// อยู่ล่างสุดไว้จนกว่าจะเลื่อนขึ้นเอง รูปโหลดทีหลังหรือช่องพิมพ์สูงขึ้นจะได้ไม่ดันออก
let stick = true
function onScroll() {
  const f = feed.value
  if (f) stick = f.scrollHeight - f.scrollTop - f.clientHeight < 40
}
useResizeObserver([content, feed], () => {
  if (stick) toBottom()
})
function toBottom() {
  stick = true
  nextTick(() => feed.value?.scrollTo({ top: feed.value.scrollHeight }))
}
watch(() => [state.room, state.view], () => {
  filter.value = 'all'
  toBottom()
})
onMounted(() => {
  toBottom()
  purgeOld().catch(console.error)
  notes.purgeOld().catch(console.error)
  shelf.purgeOld().catch(console.error)
  useSecrets().purgeOld().catch(console.error)
})
function onSent() {
  filter.value = 'all'
  toBottom()
}

function goTitle(t: Title) {
  state.view = t.shelf
  shelf.state.openId = t.id
}
function goNote(id: string) {
  state.view = 'notes'
  notes.open(id)
}
async function go(item: StashItem) {
  pinsOpen.value = false
  openRoom(item.room)
  filter.value = 'all'
  await nextTick()
  setTimeout(() => {
    const el = document.getElementById(`item-${item.id}`)
    el?.scrollIntoView({ block: 'center' })
    el?.animate([{ backgroundColor: 'color-mix(in oklch, var(--primary) 28%, transparent)' }, { backgroundColor: 'transparent' }], 1600)
  }, 60)
}

useEventListener('keydown', (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchOpen.value = !searchOpen.value
  }
})
function onDragOver(e: DragEvent) {
  if (state.view === 'chat' && e.dataTransfer?.types.includes('Files')) dragging.value = true
}
function onDragLeave(e: DragEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) dragging.value = false
}
function onDrop(e: DragEvent) {
  dragging.value = false
  composer.value?.addFiles(e.dataTransfer?.files ?? [])
}
</script>

<template>
  <div class="flex h-dvh flex-col gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] md:flex-row md:gap-3 md:p-3">
    <SideNav @search="searchOpen = true" @settings="settingsOpen = true" />

    <NotesView v-if="state.view === 'notes'" @view="viewing = $event" @settings="settingsOpen = true" />
    <VaultView v-else-if="state.view === 'vault'" @settings="settingsOpen = true" />
    <TrashView v-else-if="state.view === 'trash'" @view="viewing = $event" @settings="settingsOpen = true" />
    <ShelfView v-else-if="shelfView" :key="shelfView" :shelf="shelfView" :name="shelves[shelfView]" @settings="settingsOpen = true" />
    <main
      v-else
      class="view relative flex min-h-0 min-w-0 flex-1 flex-col gap-2 md:gap-3"
      @dragover.prevent="onDragOver" @dragleave="onDragLeave" @drop.prevent="onDrop"
    >
      <div ref="feed" class="flex min-h-0 flex-1 flex-col overflow-y-auto panel" @scroll.passive="onScroll">
        <header class="bar sticky top-0 z-10 shrink-0 border-b border-border/70">
          <div class="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-2 md:flex md:h-16 md:gap-3 md:px-4">
            <div class="flex md:hidden">
              <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" aria-label="ตั้งค่า" @click="settingsOpen = true"><Settings class="size-5.5" /></Button>
              <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" :aria-label="dark ? 'ใช้โหมดสว่าง' : 'ใช้โหมดมืด'" @click="toggle"><Sun v-if="dark" class="size-5.5" /><Moon v-else class="size-5.5" /></Button>
            </div>
            <RoomIcon :id="state.room" class="hidden md:grid" />
            <div>
              <h1 class="text-[18px] font-bold" :class="state.rooms.length > 1 && 'hidden md:block'">{{ currentRoom.name }}</h1>
              <!-- มือถือ: กดชื่อห้องเพื่อสลับห้อง -->
              <DropdownMenu v-if="state.rooms.length > 1">
                <DropdownMenuTrigger as-child>
                  <button class="flex h-11 items-center gap-1 rounded-full px-3 text-[17px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-60 md:hidden" :aria-label="`ห้อง ${currentRoom.name} กดเพื่อสลับห้อง`">{{ currentRoom.name }}<ChevronDown class="size-4 text-muted-foreground" /></button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" class="w-60">
                  <DropdownMenuItem v-for="r in state.rooms" :key="r.id" @select="openRoom(r.id)">
                    <RoomIcon :id="r.id" />{{ r.name }}
                    <Check v-if="r.id === state.room" class="ml-auto text-link" />
                    <span v-else class="ml-auto tabular-nums text-muted-foreground">{{ countOf(r.id) || '' }}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <FilterBar v-model="filter" class="ml-auto hidden md:flex" />
            <div class="flex justify-end">
              <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" aria-label="ค้นหา" @click="searchOpen = true"><Search class="size-5.5" /></Button>
              <Popover v-if="wide" v-model:open="pinsOpen">
                <PopoverTrigger as-child>
                  <Button variant="ghost" size="icon-lg" class="relative rounded-xl text-muted-foreground" :aria-label="`ของที่ปักไว้ ${pins.length} รายการ`"><Pin class="size-5.5" :class="pinsOpen && 'fill-current'" /></Button>
                </PopoverTrigger>
                <PopoverContent align="end" :side-offset="10" :collision-padding="16" class="flex max-h-[min(36rem,75dvh)] w-[26rem] flex-col overflow-hidden rounded-[20px] bg-card p-0 shadow-xl">
                  <h2 class="flex shrink-0 items-center gap-2 border-b border-border/70 px-4 py-3 text-[17px] font-semibold"><Pin class="size-4.5 text-link" />ปักไว้<span class="font-normal tabular-nums text-muted-foreground">{{ pins.length || '' }}</span></h2>
                  <div class="min-h-0 overflow-y-auto p-3"><PinList @go="go" /></div>
                </PopoverContent>
              </Popover>
              <Button v-else variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="ของที่ปักไว้" @click="pinsOpen = true"><Pin class="size-5.5" /></Button>
            </div>
          </div>
          <div class="px-3 pb-2.5 md:hidden"><FilterBar v-model="filter" /></div>
        </header>

          <div ref="content" class="mt-auto w-full px-1 pb-5 pt-2 md:px-2">
            <section v-for="d in days" :key="d.label" class="pb-1">
              <h2 class="mt-5 pl-16 md:pl-18"><span class="-ml-3 inline-block rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">{{ d.label }}</span></h2>
              <FeedItem v-for="(x, i) in d.items" :key="x.id" :item="x" :first="startsGroup(d.items, i)" @view="viewing = $event" />
            </section>
            <div v-if="!days.length" class="px-6 py-16 text-center text-muted-foreground">
              <StashMark class="mx-auto mb-4 size-20" />
              {{ filter === 'all' ? 'ห้องนี้ยังว่าง พิมพ์ วางรูป หรือลากไฟล์มาฝากได้เลย' : 'ห้องนี้ไม่มีของชนิดนี้' }}
            </div>
          </div>
      </div>

      <Composer ref="composer" @sent="onSent" />

      <div v-if="dragging" class="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-[22px] border-2 border-dashed border-primary bg-card/90">
        <p class="flex items-center gap-2 text-lg font-medium"><ImageDown class="size-6 text-primary" />วางรูปใน {{ currentRoom.name }}</p>
      </div>
    </main>

    <Sheet v-if="!wide" v-model:open="pinsOpen">
      <SheetContent side="bottom" class="h-[85dvh] gap-0 rounded-t-[24px] border-0 bg-card">
        <span class="mx-auto mt-2 h-1.5 w-9 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden="true" />
        <SheetHeader class="pb-3 pt-1"><SheetTitle class="text-center text-[17px]">ปักไว้</SheetTitle><SheetDescription class="sr-only">ของที่ปักไว้จากทุกห้อง</SheetDescription></SheetHeader>
        <div class="flex-1 overflow-y-auto px-3 pb-6"><PinList @go="go" /></div>
      </SheetContent>
    </Sheet>

    <MobileTabs />
    <SearchDialog v-model:open="searchOpen" @go="go" @note="goNote" @title="goTitle" />
    <ProfileDialog />
    <SettingsDialog v-model:open="settingsOpen" />

    <Dialog :open="Boolean(viewing)" @update:open="(o) => { if (!o) viewing = null }">
      <DialogContent v-if="viewing" class="max-w-[calc(100%-1.5rem)] gap-3 p-3 sm:max-w-4xl">
        <DialogTitle class="truncate pr-8 text-sm font-medium">{{ viewing.name }}</DialogTitle>
        <DialogDescription class="sr-only">ดูรูปเต็ม</DialogDescription>
        <StashImg :image="viewing" full class="max-h-[75dvh] min-h-48 w-full rounded-[14px] object-contain" @ready="viewSrc = $event" />
        <div class="flex flex-wrap items-center justify-end gap-2">
          <template v-if="viewSrc">
            <Button v-if="canShrink && shrinking" variant="secondary" class="rounded-xl" disabled><LoaderCircle class="animate-spin" />กำลังย่อ</Button>
            <Button v-else-if="small" as-child variant="secondary" class="rounded-xl"><a :href="small.url" :download="smallName"><ImageDown />โหลดแบบย่อ · {{ formatBytes(small.bytes) }}</a></Button>
            <Button as-child class="rounded-xl"><a :href="viewSrc" :download="viewing.name"><ImageDown />{{ viewing.original ? 'โหลดต้นฉบับ' : 'โหลดรูป' }} · {{ formatBytes(viewing.bytes) }}</a></Button>
          </template>
          <span v-else class="mr-auto text-sm text-muted-foreground">กำลังเปิดรูปเต็ม {{ formatBytes(viewing.bytes) }}</span>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
