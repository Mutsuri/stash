<script setup lang="ts">
import { Check, ChevronLeft, Copy, Ellipsis, ImageDown, ImagePlus, Link, ListChecks, Pin, PinOff, Trash2, X } from '@lucide/vue'
import { useNotes, type CheckItem, type Note } from '@/composables/useNotes'
import { MAX_ORIGINAL, storeImage } from '@/composables/useImages'
import { formatDay, formatTime, type StashImage } from '@/composables/useStash'

const props = defineProps<{ note: Note }>()
const emit = defineEmits<{ view: [image: StashImage] }>()
const { state, touch, open, remove, restore, isEmpty } = useNotes()
const { show, copy } = useToast()

// แก้ที่ตัวโน๊ตในคลังตรง ๆ แล้วนัดบันทึก
const note = computed(() => state.notes.find((x) => x.id === props.note.id) ?? props.note)
const titleEl = ref<HTMLInputElement>()
const bodyEl = ref<HTMLTextAreaElement>()
const picker = ref<HTMLInputElement>()
const root = ref<HTMLElement>()
const busy = ref(false)
const dragging = ref(false)

const changed = () => touch(props.note.id)
const status = computed(() => {
  const id = props.note.id
  if (state.errors[id]) return `ยังไม่ได้บันทึก: ${state.errors[id]}`
  if (state.saving[id]) return 'กำลังบันทึก'
  return `แก้ล่าสุด ${formatDay(note.value.updatedAt)} ${formatTime(note.value.updatedAt)}`
})
const links = computed(() => [...new Set(note.value.text.match(/https?:\/\/[^\s<>"']+/g) ?? [])])
const done = computed(() => note.value.checks.filter((c) => c.done).length)
const plain = computed(() => [note.value.title, note.value.text, ...note.value.checks.map((c) => `${c.done ? '[x]' : '[ ]'} ${c.text}`)].filter((s) => s.trim()).join('\n'))

onMounted(() => {
  if (isEmpty(note.value)) titleEl.value?.focus()
})

function focusCheck(id: string) {
  nextTick(() => root.value?.querySelector<HTMLInputElement>(`[data-check="${id}"]`)?.focus())
}
function addCheck(after?: CheckItem) {
  const item: CheckItem = { id: crypto.randomUUID(), text: '', done: false }
  const at = after ? note.value.checks.indexOf(after) + 1 : note.value.checks.length
  note.value.checks.splice(at, 0, item)
  changed()
  focusCheck(item.id)
}
function removeCheck(c: CheckItem) {
  const list = note.value.checks
  const i = list.indexOf(c)
  list.splice(i, 1)
  changed()
  const next = list[Math.max(0, i - 1)]
  if (next) focusCheck(next.id)
  else bodyEl.value?.focus()
}
function onCheckKey(e: KeyboardEvent, c: CheckItem) {
  if (e.isComposing) return
  if (e.key === 'Enter') {
    e.preventDefault()
    if (c.text.trim()) addCheck(c)
  } else if (e.key === 'Backspace' && !c.text) {
    e.preventDefault()
    removeCheck(c)
  }
}

async function addFiles(files: Iterable<File>) {
  const images = [...files].filter((f) => f.type.startsWith('image/'))
  if (!images.length) return
  busy.value = true
  const id = props.note.id
  try {
    for (const f of images) {
      if (f.size > MAX_ORIGINAL) {
        show(`${f.name} ใหญ่เกิน 20 MB`)
        continue
      }
      const img = await storeImage(f)
      // ระหว่างรอรูป อาจเปลี่ยนไปเปิดโน๊ตอื่นแล้ว
      state.notes.find((x) => x.id === id)?.images.push(img)
      touch(id)
    }
  } catch {
    show('เก็บรูปนี้ไม่ได้')
  } finally {
    busy.value = false
  }
}
function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  addFiles([...(el.files ?? [])])
  el.value = ''
}
function onPaste(e: ClipboardEvent) {
  const files = [...(e.clipboardData?.files ?? [])]
  if (!files.length) return
  e.preventDefault()
  addFiles(files)
}
function onDrop(e: DragEvent) {
  dragging.value = false
  addFiles(e.dataTransfer?.files ?? [])
}
function onDragLeave(e: DragEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) dragging.value = false
}
function removeImage(img: StashImage) {
  const id = props.note.id
  const at = note.value.images.indexOf(img)
  note.value.images.splice(at, 1)
  changed()
  // พ้นช่วงเลิกทำแล้วค่อยลบไฟล์ ถ้ายังมีที่อื่นใช้จะไม่ลบ
  setTimeout(() => useFiles().dropUnused(img.thumb ? [img.file, img.thumb] : [img.file]).catch(console.error), 15_000)
  show('เอารูปออกแล้ว', { label: 'เลิกทำ', run: () => {
    state.notes.find((x) => x.id === id)?.images.splice(at, 0, img)
    touch(id)
  } })
}
function togglePin() {
  note.value.pinned = !note.value.pinned
  changed()
}
function drop() {
  const id = props.note.id
  remove(id)
  show('ย้ายโน๊ตไปถังขยะแล้ว', { label: 'เลิกทำ', run: () => {
    restore(id)
    open(id)
  } })
}
</script>

<template>
  <div
    ref="root" class="relative flex min-h-0 flex-1 flex-col" @paste="onPaste"
    @dragover.prevent="dragging = Boolean($event.dataTransfer?.types.includes('Files'))" @dragleave="onDragLeave" @drop.prevent="onDrop"
  >
    <header class="flex h-14 shrink-0 items-center gap-1 border-b border-border/70 px-2 md:pl-6 md:pr-4">
      <Button variant="ghost" class="rounded-xl px-2 text-[16px] text-link md:hidden" @click="open(null)"><ChevronLeft class="size-6" />โน๊ต</Button>
      <p class="min-w-0 flex-1 truncate text-[13px]" :class="state.errors[note.id] ? 'text-destructive' : 'text-muted-foreground'" role="status">{{ busy ? 'กำลังเตรียมรูป' : status }}</p>
      <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="เพิ่มเช็กลิสต์" @click="addCheck()"><ListChecks class="size-5.5" /></Button>
      <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="เพิ่มรูป" @click="picker?.click()"><ImagePlus class="size-5.5" /></Button>
      <Button variant="ghost" size="icon-lg" class="rounded-xl" :class="note.pinned ? 'text-link' : 'text-muted-foreground'" :aria-pressed="note.pinned" aria-label="ปักหมุดโน๊ต" @click="togglePin"><Pin class="size-5.5" :class="note.pinned && 'fill-current'" /></Button>
      <DropdownMenu>
        <DropdownMenuTrigger as-child><Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="ตัวเลือกของโน๊ต"><Ellipsis class="size-5.5" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-52">
          <DropdownMenuItem @select="togglePin"><component :is="note.pinned ? PinOff : Pin" />{{ note.pinned ? 'เลิกปัก' : 'ปักหมุด' }}</DropdownMenuItem>
          <DropdownMenuItem :disabled="!plain" @select="copy(plain)"><Copy />คัดลอกข้อความ</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" @select="drop"><Trash2 />ลบโน๊ต</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 pb-10 pt-4 md:px-6">
        <input
          ref="titleEl" v-model="note.title" class="w-full bg-transparent text-[28px] font-bold leading-10 outline-none placeholder:text-muted-foreground/60" placeholder="หัวข้อ" aria-label="หัวข้อโน๊ต"
          @input="changed" @keydown.enter.prevent="!$event.isComposing && bodyEl?.focus()"
        >
        <textarea
          ref="bodyEl" v-model="note.text" rows="4"
          class="field-sizing-content mt-2 min-h-28 w-full resize-none bg-transparent text-[17px] leading-7 outline-none placeholder:text-muted-foreground/60"
          placeholder="เริ่มเขียน วางรูปหรือลากไฟล์มาได้เลย" aria-label="เนื้อหาโน๊ต" @input="changed"
        />

        <div v-if="links.length" class="mb-3 mt-1 flex flex-wrap gap-2">
          <a v-for="l in links" :key="l" :href="l" target="_blank" rel="noopener noreferrer" class="flex max-w-full items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-[14px] text-link outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-60"><Link class="size-4 shrink-0" /><span class="truncate">{{ l.replace(/^https?:\/\/(www\.)?/, '') }}</span></a>
        </div>

        <section v-if="note.checks.length" class="mt-2" aria-label="เช็กลิสต์">
          <p class="pb-1 text-[13px] tabular-nums text-muted-foreground">ทำแล้ว {{ done }} จาก {{ note.checks.length }}</p>
          <ul>
            <li v-for="c in note.checks" :key="c.id" class="group flex items-center gap-3 py-1">
              <button
                type="button" role="checkbox" :aria-checked="c.done" :aria-label="c.text || 'รายการใหม่'"
                class="grid size-6 shrink-0 place-items-center rounded-full border-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                :class="c.done ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50'"
                @click="c.done = !c.done; changed()"
              ><Check v-if="c.done" class="size-4" :stroke-width="3" /></button>
              <input
                v-model="c.text" :data-check="c.id" class="min-w-0 flex-1 bg-transparent text-[17px] leading-8 outline-none placeholder:text-muted-foreground/60" :class="c.done && 'text-muted-foreground line-through'"
                placeholder="รายการ" aria-label="ข้อความรายการ" @input="changed" @keydown="onCheckKey($event, c)"
              >
              <button type="button" class="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-secondary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring md:opacity-0 md:group-hover:opacity-100" :aria-label="`ลบรายการ ${c.text}`" @click="removeCheck(c)"><X class="size-4" /></button>
            </li>
          </ul>
          <button type="button" class="mt-1 rounded-full py-1 text-[16px] text-link outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-60" @click="addCheck()">เพิ่มรายการ</button>
        </section>

        <section v-if="note.images.length" class="mt-5 grid grid-cols-2 gap-2 md:grid-cols-3" aria-label="รูปในโน๊ต">
          <div v-for="img in note.images" :key="img.file" class="group relative overflow-hidden rounded-[14px]">
            <button type="button" class="block w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:opacity-70" @click="emit('view', img)"><StashImg :image="img" class="aspect-square w-full object-cover" /></button>
            <button type="button" class="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/60 text-white outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white md:opacity-0 md:group-hover:opacity-100" :aria-label="`เอา ${img.name} ออก`" @click="removeImage(img)"><X class="size-4" /></button>
          </div>
        </section>
      </div>
    </div>

    <input ref="picker" type="file" accept="image/*" multiple class="hidden" @change="onPick">
    <div v-if="dragging" class="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-[18px] border-2 border-dashed border-primary bg-background/85">
      <p class="flex items-center gap-2 text-lg font-medium"><ImageDown class="size-6 text-primary" />วางรูปในโน๊ตนี้</p>
    </div>
  </div>
</template>
