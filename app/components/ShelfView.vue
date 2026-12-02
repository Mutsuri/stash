<script setup lang="ts">
import { ExternalLink, CalendarDays, ArrowDownAZ, Check, Clock, Ellipsis, Pencil, Plus, Search, Settings, Tags, Trash2 } from '@lucide/vue'
import CoverImg from '@/components/CoverImg.vue'
import TitleDialog from '@/components/TitleDialog.vue'
import { namesOf } from '@/lib/titles'
import { useShelf, type Cat, type Shelf } from '@/composables/useShelf'

const props = defineProps<{ shelf: Shelf; name: string }>()
const emit = defineEmits<{ settings: [] }>()
const shelfStore = useShelf()
const { state, titlesOf, catsOf, find, renameCat, removeCat, restoreCat, addCat } = shelfStore
const { show } = useToast()

const NONE = '-'
const query = ref('')
const cat = ref<string | null>(null)
const sort = ref<'year' | 'added' | 'name'>('year')
/** ใช้วันเริ่มจาก AniList ถ้ายังไม่มีใช้ปีจาก "ทีวี · 2026" (ไว้ท้ายปี) ไม่มีปีไปอยู่ท้ายสุด */
function whenOf(t: { info?: string; start?: number }) {
  if (t.start) return t.start
  const y = t.info?.match(/\b(19|20)\d{2}\b/)?.[0]
  return y ? Number(y) * 10000 + 1332 : Infinity
}
onMounted(() => shelfStore.fillStarts().catch(console.error))
/** ลิงก์ไปอ่าน/ดู เปิดได้เฉพาะ http(s) */
function hrefOf(raw: string) {
  const v = raw.trim()
  if (!v) return null
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}
const adding = ref<{ start?: string } | null>(null)
const managing = ref(false)
const renaming = ref<string | null>(null)
const renameText = ref('')
const newCat = ref('')

const all = computed(() => titlesOf(props.shelf))
const cats = computed(() => catsOf(props.shelf))
const known = computed(() => new Set(cats.value.map((c) => c.id)))
const bare = computed(() => all.value.filter((t) => !t.cats.some((c) => known.value.has(c))))
const count = (id: string) => all.value.filter((t) => t.cats.includes(id)).length
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  let list = cat.value === NONE ? bare.value : cat.value ? all.value.filter((t) => t.cats.includes(cat.value!)) : all.value
  if (q) list = list.filter((t) => [t.name, t.jp ?? '', ...t.aliases, t.note].join('\n').toLowerCase().includes(q))
  return [...list].sort((a, b) => {
    if (sort.value === 'name') return a.name.localeCompare(b.name, 'th')
    if (sort.value === 'year') {
      const d = whenOf(a) - whenOf(b)
      if (d && !Number.isNaN(d)) return d
    }
    return a.createdAt - b.createdAt
  })
})
const current = computed(() => {
  const t = find(state.openId)
  return t?.shelf === props.shelf ? t : undefined
})
// หมวดที่เลือกถูกลบไปแล้ว
watch([known, bare], () => {
  if (cat.value === NONE ? !bare.value.length : cat.value && !known.value.has(cat.value)) cat.value = null
})
watch(() => state.wanted, (w) => {
  if (w === null) return
  adding.value = { start: w }
  state.wanted = null
}, { immediate: true })

function startRename(c: Cat) {
  renaming.value = c.id
  renameText.value = c.name
}
async function finishRename() {
  if (renaming.value) await renameCat(renaming.value, renameText.value)
  renaming.value = null
}
async function dropCat(c: Cat) {
  await removeCat(c.id)
  show(`ลบหมวด ${c.name} แล้ว`, { label: 'เลิกทำ', run: () => restoreCat(c.id) })
}
async function makeCat() {
  if (!newCat.value.trim()) return
  await addCat(props.shelf, newCat.value)
  newCat.value = ''
}
const chip = 'h-9 shrink-0 rounded-xl px-3.5 text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring'
</script>

<template>
  <section class="view flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden panel" :aria-label="name">
    <header class="flex shrink-0 items-center gap-2 px-4 pt-4 md:px-6">
      <h1 class="text-[22px] font-bold">{{ name }}</h1>
      <span class="tabular-nums text-muted-foreground">{{ all.length || '' }}</span>
      <label class="ml-auto hidden h-10 w-64 items-center gap-2 rounded-xl bg-secondary px-3 focus-within:ring-2 focus-within:ring-ring md:flex">
        <Search class="size-4 shrink-0 text-muted-foreground" />
        <input v-model="query" type="search" class="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" placeholder="ค้นบนชั้น" aria-label="ค้นบนชั้น" autocomplete="off">
      </label>
      <div class="flex max-md:ml-auto">
        <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground md:hidden" aria-label="ตั้งค่า" @click="emit('settings')"><Settings class="size-5.5" /></Button>
        <DropdownMenu>
          <DropdownMenuTrigger as-child><Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="ตัวเลือกของชั้น"><Ellipsis class="size-5.5" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-56">
            <DropdownMenuItem @select="sort = 'year'"><CalendarDays />ตามปีที่ออก<Check v-if="sort === 'year'" class="ml-auto text-link" /></DropdownMenuItem>
            <DropdownMenuItem @select="sort = 'added'"><Clock />ตามลำดับที่เพิ่ม<Check v-if="sort === 'added'" class="ml-auto text-link" /></DropdownMenuItem>
            <DropdownMenuItem @select="sort = 'name'"><ArrowDownAZ />เรียงตามชื่อ<Check v-if="sort === 'name'" class="ml-auto text-link" /></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem @select="managing = true"><Tags />จัดการหมวดหมู่</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button class="ml-1 h-10 rounded-xl" @click="adding = {}"><Plus class="size-4.5" />เพิ่มเรื่อง</Button>
      </div>
    </header>
    <label class="mx-4 mt-2 flex h-10 shrink-0 items-center gap-2 rounded-xl bg-secondary px-3 md:hidden">
      <Search class="size-4 shrink-0 text-muted-foreground" />
      <input v-model="query" type="search" class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" placeholder="ค้นบนชั้น" aria-label="ค้นบนชั้น" autocomplete="off">
    </label>

    <div class="flex shrink-0 gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] md:px-6" role="group" aria-label="หมวดหมู่">
      <button :class="[chip, cat === null ? 'bg-foreground text-background' : 'bg-secondary text-muted-foreground hover:text-foreground']" :aria-pressed="cat === null" @click="cat = null">ทั้งหมด</button>
      <button v-for="c in cats" :key="c.id" :class="[chip, cat === c.id ? 'bg-foreground text-background' : 'bg-secondary text-muted-foreground hover:text-foreground']" :aria-pressed="cat === c.id" @click="cat = c.id">{{ c.name }} <span class="tabular-nums opacity-60">{{ count(c.id) }}</span></button>
      <button v-if="cats.length && bare.length" :class="[chip, cat === NONE ? 'bg-foreground text-background' : 'bg-secondary text-muted-foreground hover:text-foreground']" :aria-pressed="cat === NONE" @click="cat = NONE">ไม่มีหมวด <span class="tabular-nums opacity-60">{{ bare.length }}</span></button>
      <button :class="[chip, 'text-link']" @click="managing = true">{{ cats.length ? 'แก้หมวด' : '+ ตั้งหมวดหมู่' }}</button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-4 pb-6 md:px-6">
      <ul v-if="shown.length" class="grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] md:gap-x-5">
        <li v-for="t in shown" :key="t.id" class="relative">
          <button class="group block w-full rounded-[12px] text-left outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:opacity-70" @click="state.openId = t.id">
            <CoverImg :name="namesOf(t).th || t.name" :url="t.coverUrl" :image="t.cover" class="transition-transform duration-200 group-hover:-translate-y-1" />
            <span class="mt-2 line-clamp-2 text-[14px] font-medium leading-5 md:text-[15px]" :title="namesOf(t).th || namesOf(t).jp">{{ namesOf(t).th || namesOf(t).jp }}</span>
            <span v-if="namesOf(t).th && namesOf(t).jp" class="mt-0.5 line-clamp-2 text-xs leading-4 text-muted-foreground" :title="namesOf(t).jp">{{ namesOf(t).jp }}</span>
          </button>
          <a
            v-if="hrefOf(t.link)" :href="hrefOf(t.link)!" target="_blank" rel="noopener noreferrer"
            class="absolute right-2 top-2 flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-[13px] font-semibold text-primary-foreground shadow-md outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
            :aria-label="`${shelf === 'books' ? 'อ่าน' : 'ดู'} ${namesOf(t).th || t.name}`"
          ><ExternalLink class="size-3.5" />{{ shelf === 'books' ? 'อ่าน' : 'ดู' }}</a>
        </li>
      </ul>
      <div v-else class="grid h-full place-items-center p-8 text-center text-muted-foreground">
        <div>
          <StashMark class="mx-auto mb-4 size-20" />
          <p>{{ query ? 'ไม่เจอบนชั้น ลองคำที่สั้นลง' : cat ? 'หมวดนี้ยังไม่มีเรื่อง' : 'ชั้นยังว่าง' }}</p>
          <Button v-if="!query" class="mt-4 rounded-xl px-5" @click="adding = {}"><Plus />เพิ่มเรื่อง</Button>
        </div>
      </div>
    </div>

    <TitleDialog v-if="adding" :shelf="shelf" :start="adding.start" :cat="cat && cat !== NONE ? cat : undefined" @close="adding = null" />
    <TitleDialog v-else-if="current" :key="current.id" :shelf="shelf" :title="current" @close="state.openId = null" />

    <Dialog v-model:open="managing">
      <DialogContent class="gap-4 bg-card p-5 sm:max-w-sm">
        <DialogTitle class="text-center text-[17px]">หมวดหมู่</DialogTitle>
        <DialogDescription class="text-center text-[13px]">ลบหมวดแล้ว เรื่องในหมวดยังอยู่บนชั้น</DialogDescription>
        <ul class="max-h-[50dvh] divide-y overflow-y-auto rounded-[14px] bg-secondary">
          <li v-for="c in cats" :key="c.id" class="flex min-h-12 items-center gap-1 pl-4 pr-2">
            <form v-if="renaming === c.id" class="flex min-w-0 flex-1 items-center" @submit.prevent="finishRename">
              <input v-model="renameText" autofocus maxlength="30" class="min-w-0 flex-1 bg-transparent text-[16px] outline-none" aria-label="ชื่อหมวด">
              <Button type="submit" variant="ghost" class="rounded-xl text-link">เสร็จ</Button>
            </form>
            <template v-else>
              <span class="min-w-0 flex-1 truncate text-[16px]">{{ c.name }} <span class="tabular-nums text-muted-foreground">{{ count(c.id) }}</span></span>
              <Button variant="ghost" size="icon" class="rounded-xl text-muted-foreground" :aria-label="`เปลี่ยนชื่อ ${c.name}`" @click="startRename(c)"><Pencil /></Button>
              <Button variant="ghost" size="icon" class="rounded-xl text-destructive" :aria-label="`ลบหมวด ${c.name}`" @click="dropCat(c)"><Trash2 /></Button>
            </template>
          </li>
          <li><form class="flex min-h-12 items-center pl-4 pr-2" @submit.prevent="makeCat">
            <input v-model="newCat" maxlength="30" class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" placeholder="หมวดใหม่" aria-label="ชื่อหมวดใหม่">
            <Button type="submit" variant="ghost" class="rounded-xl text-link" :disabled="!newCat.trim()">เพิ่ม</Button>
          </form></li>
        </ul>
      </DialogContent>
    </Dialog>
  </section>
</template>
