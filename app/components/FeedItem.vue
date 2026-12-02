<script setup lang="ts">
import { BookOpen, CalendarDays, Check, Clapperboard, Copy, Ellipsis, ExternalLink, FolderInput, NotebookPen, Pencil, Pin, PinOff, Trash2 } from '@lucide/vue'
import { firstUrl, formatDay, formatTime, isMoving, splitLinks, type StashImage, type StashItem } from '@/composables/useStash'
import Avatar from '@/components/Avatar.vue'
import { useProfile } from '@/composables/useProfile'
import { useShelf } from '@/composables/useShelf'
import { useNotes } from '@/composables/useNotes'

const props = defineProps<{ item: StashItem; first: boolean }>()
const emit = defineEmits<{ view: [image: StashImage] }>()
const { state, togglePin, move, remove, restore, roomName, edit, setDate } = useStash()
const { copy, show } = useToast()
const notes = useNotes()
const profile = useProfile()
const shelf = useShelf()

const iso = computed(() => new Date(props.item.at).toISOString())
const url = computed(() => (props.item.kind === 'link' ? firstUrl(props.item.text) : null))
const host = computed(() => url.value?.hostname.replace(/^www\./, '') ?? '')
/** ทั้งข้อความมีแต่ลิงก์ โชว์การ์ดอย่างเดียวพอ */
const bare = computed(() => Boolean(url.value) && splitLinks(props.item.text.trim()).length === 1)
/** ส่วนท้ายของลิงก์ ไม่โชว์ถ้าเป็นหน้าแรกของเว็บ */
const path = computed(() => (url.value ? decode(url.value.pathname + url.value.search).replace(/^\/$/, '') : ''))

function decode(s: string) {
  try {
    return decodeURI(s)
  } catch {
    return s
  }
}
// แก้ข้อความในแถว: Enter บันทึก Shift+Enter ขึ้นบรรทัด Esc ยกเลิก
const editing = computed(() => state.editing === props.item.id)
const draft = ref('')
const editor = ref<HTMLTextAreaElement>()
const saving = ref(false)
watch(editing, (on) => {
  if (!on) return
  draft.value = props.item.text
  nextTick(() => {
    const el = editor.value
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
    el.scrollIntoView({ block: 'nearest' })
  })
}, { immediate: true })
function startEdit() {
  state.editing = props.item.id
}
function cancelEdit() {
  if (editing.value) state.editing = null
}
async function saveEdit() {
  if (saving.value) return
  saving.value = true
  try {
    await edit(props.item.id, draft.value)
    state.editing = null
  } catch (err) {
    show(err instanceof Error ? err.message : 'แก้ไม่ได้')
  } finally {
    saving.value = false
  }
}
function onEditKey(e: KeyboardEvent) {
  if (e.isComposing) return
  if (e.key === 'Escape') {
    e.preventDefault()
    cancelEdit()
  } else if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) {
    e.preventDefault()
    saveEdit()
  }
}
// เปลี่ยนวันที่: เลือกวันใหม่ เวลาในวันคงเดิม
const dateOpen = ref(false)
const dateValue = ref('')
const pad = (n: number) => String(n).padStart(2, '0')
const toInput = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const picked = computed(() => {
  const m = dateValue.value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(props.item.at)
  d.setFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d.getTime()
})
const pickedLabel = computed(() => picked.value === null ? '' : new Date(picked.value).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
function openDate() {
  dateValue.value = toInput(props.item.at)
  dateOpen.value = true
}
async function saveDate() {
  const at = picked.value
  if (at === null) return
  try {
    await setDate(props.item.id, at)
    dateOpen.value = false
    show(`ย้ายไป${formatDay(at)}แล้ว`)
  } catch (err) {
    show(err instanceof Error ? err.message : 'เปลี่ยนวันที่ไม่ได้')
  }
}
function drop() {
  const id = props.item.id
  remove(id)
  show('ย้ายไปถังขยะแล้ว', { label: 'เลิกทำ', run: () => restore(id) })
}
/** เปิดหน้าเพิ่มเข้าชั้นพร้อมค้นข้อความนี้ */
function toShelf(view: 'books' | 'anime') {
  shelf.state.wanted = props.item.text.trim().split('\n')[0]!.slice(0, 80)
  state.view = view
}
function toNote() {
  const id = notes.create({ text: props.item.text, images: props.item.images })
  show('เก็บเป็นโน๊ตแล้ว', { label: 'เปิดโน๊ต', run: () => {
    state.view = 'notes'
    notes.open(id)
  } })
}
function moveTo(room: string) {
  const from = props.item.room
  const id = props.item.id
  move(id, room)
  show(`ย้ายไป ${roomName(room)}`, { label: 'เลิกทำ', run: () => move(id, from) })
}
const act = 'grid size-8 place-items-center rounded-[10px] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
const embed = 'mt-1 flex w-full max-w-md items-center gap-3 rounded-2xl border bg-secondary px-4 py-3 text-left outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:opacity-60'
</script>

<template>
  <ContextMenu>
    <ContextMenuTrigger as-child :disabled="editing">
      <article
        :id="`item-${item.id}`"
        class="group relative flex gap-3 rounded-2xl px-3 py-1 transition-colors md:gap-4 md:px-4"
        :class="[first && 'mt-4', item.pinned ? 'bg-primary/15 hover:bg-primary/20 dark:bg-primary/7 dark:hover:bg-primary/12' : 'hover:bg-secondary/50']"
      >
        <!-- ขอบซ้าย: รูปประจำตัวของชิ้นแรกในกลุ่ม ชิ้นถัดไปโชว์เวลาตอนชี้ -->
        <div class="w-10 shrink-0">
          <button v-if="first" class="mt-0.5 block rounded-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:opacity-70" aria-label="แก้โปรไฟล์" @click="profile.state.editing = true"><Avatar class="size-10" /></button>
          <time v-else class="block text-right text-[11px] leading-6 tabular-nums text-muted-foreground opacity-0 group-hover:opacity-100" :datetime="iso">{{ formatTime(item.at) }}</time>
        </div>

        <div class="min-w-0 flex-1 pb-0.5 max-md:pr-8">
          <p v-if="first" class="flex items-baseline gap-2 leading-6">
            <span class="text-[15px] font-semibold">{{ profile.displayName.value }}</span>
            <time class="text-xs tabular-nums text-muted-foreground" :datetime="iso">{{ formatDay(item.at) }} {{ formatTime(item.at) }}</time>
          </p>

          <form v-if="editing" class="mt-1 w-full" @submit.prevent="saveEdit">
            <textarea
              ref="editor" v-model="draft" rows="1"
              class="field-sizing-content max-h-80 min-h-11 w-full resize-none rounded-xl border bg-secondary px-3 py-2.5 text-[16px] leading-6 outline-none focus-visible:border-ring"
              aria-label="แก้ข้อความ" :placeholder="item.images?.length ? 'คำบรรยายรูป (ไม่ใส่ก็ได้)' : ''" @keydown="onEditKey"
            />
            <div class="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <span class="max-md:hidden">Enter บันทึก · Shift+Enter ขึ้นบรรทัดใหม่ · Esc ยกเลิก</span>
              <span class="flex-1" />
              <Button type="button" variant="ghost" size="sm" class="rounded-xl" @click="cancelEdit">ยกเลิก</Button>
              <Button type="submit" size="sm" class="rounded-xl" :disabled="saving"><Check />บันทึก</Button>
            </div>
          </form>
          <p v-else-if="item.text && !bare" class="max-w-4xl whitespace-pre-wrap break-words text-[16px] leading-6">
            <template v-for="(part, i) in splitLinks(item.text)" :key="i">
              <a v-if="part.url" :href="part.text" target="_blank" rel="noopener noreferrer" class="text-link hover:underline">{{ part.text }}</a>
              <template v-else>{{ part.text }}</template>
            </template>
            <span v-if="item.editedAt" class="ml-1.5 whitespace-nowrap text-xs text-muted-foreground" :title="`แก้เมื่อ ${formatDay(item.editedAt)} ${formatTime(item.editedAt)}`">(แก้ไขแล้ว)</span>
          </p>

          <a v-if="url && !editing" :href="url.href" target="_blank" rel="noopener noreferrer" :class="[embed, 'hover:bg-accent']">
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[13px] leading-5 text-muted-foreground">{{ host }}</span>
              <span class="block truncate text-[16px] font-semibold leading-6 text-link">{{ path || host }}<span v-if="bare && item.editedAt" class="ml-1.5 text-xs font-normal text-muted-foreground">(แก้ไขแล้ว)</span></span>
            </span>
            <ExternalLink class="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </a>

          <div v-if="item.images?.length" class="mt-1 grid gap-1" :class="item.images.length > 1 ? 'max-w-lg grid-cols-2' : 'w-fit max-w-full'">
            <button
              v-for="(img, i) in item.images" :key="i"
              class="relative overflow-hidden rounded-2xl outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:opacity-70"
              @click="emit('view', img)"
            >
              <StashImg :image="img" class="object-cover" :class="item.images.length > 1 ? 'aspect-[4/3] w-full' : 'max-h-80 min-h-20 min-w-24 max-w-full'" />
              <span v-if="isMoving(img)" class="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">GIF</span>
            </button>
          </div>
        </div>

        <Pin v-if="item.pinned" class="absolute right-4 top-2 size-3.5 fill-current text-link group-hover:opacity-0 max-md:right-11" aria-label="ปักหมุดแล้ว" />

        <!-- แถบปุ่มลัด ลอยเหนือมุมขวาของแถวตอนชี้ -->
        <div v-if="!editing" class="absolute right-2 top-0 z-[1] flex rounded-xl p-0.5 md:-top-4 md:right-4 md:border md:bg-popover md:opacity-0 md:shadow-md md:group-hover:opacity-100 md:group-has-focus-visible:opacity-100 md:group-has-data-[state=open]:opacity-100">
          <button :class="[act, 'max-md:hidden']" :aria-label="item.pinned ? 'เลิกปัก' : 'ปักหมุด'" @click="togglePin(item.id)"><component :is="item.pinned ? PinOff : Pin" class="size-4" /></button>
          <button :class="[act, 'max-md:hidden']" aria-label="แก้ไข" @click="startEdit"><Pencil class="size-4" /></button>
          <a v-if="url" :class="[act, 'max-md:hidden']" :href="url.href" target="_blank" rel="noopener noreferrer" aria-label="เปิดลิงก์"><ExternalLink class="size-4" /></a>
          <button v-if="item.text" :class="[act, 'max-md:hidden']" aria-label="คัดลอก" @click="copy(item.text)"><Copy class="size-4" /></button>
          <DropdownMenu>
            <DropdownMenuTrigger as-child><button :class="act" aria-label="ตัวเลือกของรายการนี้"><Ellipsis class="size-4" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="w-56">
              <DropdownMenuItem @select="togglePin(item.id)"><component :is="item.pinned ? PinOff : Pin" />{{ item.pinned ? 'เลิกปัก' : 'ปักหมุด' }}</DropdownMenuItem>
              <DropdownMenuItem @select="startEdit"><Pencil />แก้ไข</DropdownMenuItem>
              <DropdownMenuItem @select="openDate"><CalendarDays />เปลี่ยนวันที่</DropdownMenuItem>
              <DropdownMenuItem v-if="item.text" @select="copy(item.text)"><Copy />คัดลอก</DropdownMenuItem>
              <DropdownMenuItem @select="toNote"><NotebookPen />เก็บเป็นโน๊ต</DropdownMenuItem>
              <template v-if="item.kind === 'text'"><DropdownMenuItem @select="toShelf('books')"><BookOpen />เก็บเข้าชั้นหนังสือ</DropdownMenuItem><DropdownMenuItem @select="toShelf('anime')"><Clapperboard />เก็บเข้าชั้นอนิเมะ</DropdownMenuItem></template>
              <DropdownMenuSub v-if="state.rooms.length > 1">
                <DropdownMenuSubTrigger class="gap-2"><FolderInput class="size-4 text-muted-foreground" />ย้ายไปห้อง</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem v-for="r in state.rooms.filter((r) => r.id !== item.room)" :key="r.id" @select="moveTo(r.id)"><RoomIcon :id="r.id" />{{ r.name }}</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" @select="drop"><Trash2 />ลบ</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </article>
    </ContextMenuTrigger>
    <ContextMenuContent class="w-56">
      <ContextMenuItem @select="togglePin(item.id)"><component :is="item.pinned ? PinOff : Pin" />{{ item.pinned ? 'เลิกปัก' : 'ปักหมุด' }}</ContextMenuItem>
      <ContextMenuItem @select="startEdit"><Pencil />แก้ไข</ContextMenuItem>
      <ContextMenuItem @select="openDate"><CalendarDays />เปลี่ยนวันที่</ContextMenuItem>
      <ContextMenuItem v-if="item.text" @select="copy(item.text)"><Copy />คัดลอก</ContextMenuItem>
      <ContextMenuItem @select="toNote"><NotebookPen />เก็บเป็นโน๊ต</ContextMenuItem>
      <template v-if="item.kind === 'text'"><ContextMenuItem @select="toShelf('books')"><BookOpen />เก็บเข้าชั้นหนังสือ</ContextMenuItem><ContextMenuItem @select="toShelf('anime')"><Clapperboard />เก็บเข้าชั้นอนิเมะ</ContextMenuItem></template>
      <ContextMenuSub v-if="state.rooms.length > 1">
        <ContextMenuSubTrigger class="gap-2"><FolderInput class="size-4 text-muted-foreground" />ย้ายไปห้อง</ContextMenuSubTrigger>
        <ContextMenuSubContent>
          <ContextMenuItem v-for="r in state.rooms.filter((r) => r.id !== item.room)" :key="r.id" @select="moveTo(r.id)"><RoomIcon :id="r.id" />{{ r.name }}</ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" @select="drop"><Trash2 />ลบ</ContextMenuItem>
    </ContextMenuContent>
  </ContextMenu>

  <Dialog v-model:open="dateOpen">
    <DialogContent class="gap-4 bg-card p-5 sm:max-w-sm">
      <DialogTitle class="text-[17px]">เปลี่ยนวันที่</DialogTitle>
      <DialogDescription class="text-[14px]">เวลา {{ formatTime(item.at) }} น. คงเดิม ข้อความจะย้ายไปอยู่ในวันที่เลือก</DialogDescription>
      <form class="space-y-3" @submit.prevent="saveDate">
        <input v-model="dateValue" type="date" required class="h-12 w-full rounded-xl border bg-secondary px-3 text-[16px] outline-none [color-scheme:light] focus-visible:border-ring dark:[color-scheme:dark]" aria-label="วันที่">
        <p class="min-h-6 text-[15px] font-medium text-link">{{ pickedLabel }}</p>
        <div class="flex gap-2">
          <Button type="button" variant="secondary" class="flex-1 rounded-xl" @click="dateOpen = false">ยกเลิก</Button>
          <Button type="submit" class="flex-1 rounded-xl" :disabled="picked === null">บันทึก</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
