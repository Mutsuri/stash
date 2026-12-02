<script setup lang="ts">
import { Check, ExternalLink, LoaderCircle, Plus, Search } from '@lucide/vue'
import CoverImg from '@/components/CoverImg.vue'
import { useShelf, type Shelf, type Title, type TitleInput } from '@/composables/useShelf'
import { MAX_ORIGINAL, storeImage } from '@/composables/useImages'
import type { StashImage } from '@/composables/useStash'
import { searchAniList, type Found } from '@/lib/anilist'
import { headline, namesOf, splitName } from '@/lib/titles'

// title: แก้เรื่องเดิม, ไม่มี = เพิ่มใหม่
const props = defineProps<{ shelf: Shelf; title?: Title; start?: string; cat?: string }>()
const emit = defineEmits<{ close: [] }>()
const { catsOf, same, add, update, addCat, remove, restore, state } = useShelf()
const { show } = useToast()

const step = ref<'search' | 'form'>(props.title ? 'form' : 'search')
const query = ref(props.start ?? '')
const results = ref<Found[]>([])
const searching = ref(false)
const searched = ref('')
const error = ref('')
const busy = ref(false)
const picker = ref<HTMLInputElement>()
const newCat = ref('')
const pickedFile = ref<File>()
const preview = ref('')

const blank = (): TitleInput & { th: string; jp: string } => ({ name: '', th: '', jp: '', aliases: [], cats: props.cat ? [props.cat] : [], link: '', note: '' })
const draft = reactive<TitleInput & { th: string; jp: string }>(props.title
  ? { name: props.title.name, ...namesOf(props.title), aliases: [...props.title.aliases], anilistId: props.title.anilistId, coverUrl: props.title.coverUrl, cover: props.title.cover, info: props.title.info, start: props.title.start, cats: [...props.title.cats], link: props.title.link, note: props.title.note }
  : blank())
const shownName = computed(() => headline(draft))
const cats = computed(() => catsOf(props.shelf))
const dup = computed(() => same(props.shelf, draft, props.title?.id))
const link = computed(() => {
  const raw = draft.link.trim()
  if (!raw) return null
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
})

let timer: ReturnType<typeof setTimeout> | undefined
let ctrl: AbortController | undefined
watch(query, (q) => {
  clearTimeout(timer)
  ctrl?.abort()
  error.value = ''
  if (q.trim().length < 2) {
    results.value = []
    searching.value = false
    searched.value = ''
    return
  }
  searching.value = true
  timer = setTimeout(async () => {
    const mine = (ctrl = new AbortController())
    try {
      const found = await searchAniList(q.trim(), props.shelf === 'books' ? 'MANGA' : 'ANIME', mine.signal)
      if (mine.signal.aborted) return
      results.value = found
      searched.value = q.trim()
    } catch (err) {
      if (mine.signal.aborted) return
      results.value = []
      error.value = err instanceof Error ? err.message : 'ค้นไม่ได้'
    }
    searching.value = false
  }, 500)
}, { immediate: true })
onBeforeUnmount(() => {
  clearTimeout(timer)
  ctrl?.abort()
  if (preview.value) URL.revokeObjectURL(preview.value)
})

function choose(f: Found) {
  Object.assign(draft, blank(), { th: f.th, jp: f.jp, aliases: f.aliases, anilistId: f.anilistId, coverUrl: f.cover, info: f.info, start: f.start })
  step.value = 'form'
}
function manual() {
  Object.assign(draft, blank(), { ...splitName(query.value), anilistId: undefined, coverUrl: undefined, info: undefined, start: undefined })
  step.value = 'form'
}
function toggleCat(id: string) {
  const i = draft.cats.indexOf(id)
  if (i < 0) draft.cats.push(id)
  else draft.cats.splice(i, 1)
}
async function makeCat() {
  if (!newCat.value.trim()) return
  const id = await addCat(props.shelf, newCat.value)
  if (!draft.cats.includes(id)) draft.cats.push(id)
  newCat.value = ''
}
function takeCover(f?: File) {
  if (!f || step.value !== 'form') return
  if (!f.type.startsWith('image/')) return show('เลือกไฟล์รูป')
  if (f.size > MAX_ORIGINAL) return show('รูปใหญ่เกิน 20 MB')
  pickedFile.value = f
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = URL.createObjectURL(f)
}
function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  takeCover(el.files?.[0])
  el.value = ''
}
function clearCover() {
  pickedFile.value = undefined
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  draft.cover = undefined
}
async function submit() {
  if (!shownName.value || busy.value) return
  busy.value = true
  try {
    await makeCat()
    let cover: StashImage | undefined = draft.cover
    if (pickedFile.value) cover = await storeImage(pickedFile.value, true)
    // เก็บเฉพาะหมวดที่ยังมีอยู่
    const known = new Set(catsOf(props.shelf).map((c) => c.id))
    const input: TitleInput = { ...draft, name: shownName.value, th: draft.th.trim(), jp: draft.jp.trim(), link: draft.link.trim(), note: draft.note.trim(), cover, cats: draft.cats.filter((c) => known.has(c)), aliases: [...draft.aliases] }
    if (props.title) await update(props.title.id, input)
    else await add(props.shelf, input)
    emit('close')
  } catch (err) {
    show(err instanceof Error ? err.message : 'บันทึกไม่ได้')
  } finally {
    busy.value = false
  }
}
async function del() {
  if (!props.title) return
  const id = props.title.id
  await remove(id)
  emit('close')
  show('ย้ายไปถังขยะแล้ว', { label: 'เลิกทำ', run: () => restore(id) })
}
const owned = (f: Found) => state.titles.some((x) => x.shelf === props.shelf && !x.deletedAt && x.anilistId === f.anilistId)
const label = 'block px-4 pt-2.5 text-[13px] leading-5 text-muted-foreground'
const field = 'w-full min-w-0 bg-transparent px-4 pb-2.5 text-[17px] leading-6 outline-none placeholder:text-muted-foreground/60'
</script>

<template>
  <Dialog :open="true" @update:open="(o) => { if (!o) emit('close') }">
    <DialogContent
      class="flex max-h-[88dvh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl"
      @paste="takeCover($event.clipboardData?.files[0])" @dragover.prevent @drop.prevent="takeCover($event.dataTransfer?.files[0])"
    >
      <DialogTitle class="shrink-0 px-5 pb-3 pt-4 text-center text-[17px]">{{ title ? 'แก้ไขเรื่อง' : step === 'search' ? 'เพิ่มเข้าชั้น' : 'เพิ่มเรื่อง' }}</DialogTitle>
      <DialogDescription class="sr-only">ค้นชื่อเรื่องหรือเพิ่มเอง แล้วเลือกหมวดหมู่</DialogDescription>

      <template v-if="step === 'search'">
        <label class="mx-5 mb-3 flex h-11 shrink-0 items-center gap-2 rounded-[12px] bg-secondary px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search class="size-5 shrink-0 text-muted-foreground" />
          <input v-model="query" type="search" autofocus class="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground" :placeholder="shelf === 'books' ? 'ชื่อมังงะหรือไลต์โนเวล (อังกฤษ/ญี่ปุ่น)' : 'ชื่ออนิเมะ (อังกฤษ/ญี่ปุ่น)'" aria-label="ค้นชื่อเรื่อง" autocomplete="off">
          <LoaderCircle v-if="searching" class="size-5 animate-spin text-muted-foreground" />
        </label>
        <div class="min-h-64 flex-1 overflow-y-auto px-5 pb-5">
          <p v-if="error" class="py-6 text-center text-[15px] text-destructive" role="alert">{{ error }}</p>
          <p v-else-if="!results.length && searched && !searching" class="py-6 text-center text-[15px] text-muted-foreground">ไม่เจอใน AniList ลองชื่ออังกฤษ หรือเพิ่มเอง</p>
          <p v-else-if="!results.length && !searching" class="py-6 text-center text-[15px] text-muted-foreground">พิมพ์ชื่ออย่างน้อย 2 ตัว ปกกับชื่อจะขึ้นให้เลือก</p>
          <ul class="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
            <li v-for="f in results" :key="f.anilistId">
              <button type="button" class="block w-full rounded-[12px] text-left outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring active:opacity-70 disabled:opacity-45" :disabled="owned(f)" @click="choose(f)">
                <CoverImg :name="f.th || f.jp" :url="f.cover" />
                <span class="mt-1.5 line-clamp-2 text-[14px] font-medium leading-5">{{ f.th || f.jp }}</span>
                <span v-if="f.th" class="line-clamp-2 text-xs leading-4 text-muted-foreground">{{ f.jp }}</span>
                <span class="block text-xs text-muted-foreground">{{ owned(f) ? 'มีบนชั้นแล้ว' : f.info }}</span>
              </button>
            </li>
          </ul>
        </div>
        <div class="shrink-0 border-t border-border/70 p-3 text-center"><Button variant="ghost" class="rounded-xl text-[16px] text-link" @click="manual"><Plus />เพิ่มเอง{{ query.trim() ? ` "${query.trim().slice(0, 30)}"` : '' }}</Button></div>
      </template>

      <form v-else class="flex min-h-0 flex-1 flex-col" @submit.prevent="submit">
        <div class="grid min-h-0 flex-1 gap-5 overflow-y-auto px-5 pb-5 sm:grid-cols-[11rem_1fr]">
          <div class="mx-auto w-40 sm:w-full">
            <button type="button" class="block w-full rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-70" aria-label="เปลี่ยนปก" @click="picker?.click()">
              <img v-if="preview" :src="preview" alt="ปกใหม่" class="aspect-[2/3] w-full rounded-[12px] object-cover">
              <CoverImg v-else :name="shownName" :url="draft.coverUrl" :image="draft.cover" />
            </button>
            <div class="mt-1 flex flex-wrap justify-center">
              <Button type="button" variant="ghost" size="sm" class="rounded-xl text-link" @click="picker?.click()">เปลี่ยนปก</Button>
              <Button v-if="preview || draft.cover" type="button" variant="ghost" size="sm" class="rounded-xl text-link" @click="clearCover">{{ draft.coverUrl ? 'ใช้ปกเดิม' : 'เอาปกออก' }}</Button>
            </div>
            <p v-if="draft.info" class="text-center text-xs text-muted-foreground">{{ draft.info }}</p>
          </div>

          <div class="min-w-0 space-y-4">
            <div class="divide-y overflow-hidden rounded-[14px] bg-secondary">
              <label class="block"><span :class="label">ชื่อไทย</span><input v-model="draft.th" :class="field" placeholder="ไม่ใส่ก็ได้" autocomplete="off"></label>
              <label class="block"><span :class="label">ชื่อญี่ปุ่น</span><input v-model="draft.jp" :class="field" placeholder="โรมาจิหรือตัวญี่ปุ่น" autocomplete="off"></label>
              <div class="flex items-center">
                <label class="block min-w-0 flex-1"><span :class="label">{{ shelf === 'books' ? 'ลิงก์ไปอ่าน' : 'ลิงก์ไปดู' }}</span><input v-model="draft.link" :class="field" placeholder="ไม่ใส่ก็ได้" autocomplete="off" inputmode="url"></label>
                <Button v-if="link" as-child variant="ghost" size="icon-lg" class="mr-2 rounded-xl text-muted-foreground"><a :href="link" target="_blank" rel="noopener noreferrer" aria-label="เปิดลิงก์"><ExternalLink class="size-5" /></a></Button>
              </div>
              <label class="block"><span :class="label">โน๊ต</span><textarea v-model="draft.note" rows="2" class="field-sizing-content min-h-14 resize-none" :class="field" placeholder="ไม่ใส่ก็ได้" /></label>
            </div>
            <p v-if="dup" class="px-1 text-[13px] text-destructive">มี "{{ dup.name }}" บนชั้นแล้ว</p>

            <fieldset>
              <legend class="px-1 pb-2 text-[13px] text-muted-foreground">หมวดหมู่ (เลือกได้หลายหมวด)</legend>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="c in cats" :key="c.id" type="button" role="checkbox" :aria-checked="draft.cats.includes(c.id)"
                  class="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  :class="draft.cats.includes(c.id) ? 'bg-primary text-primary-foreground' : 'bg-secondary'" @click="toggleCat(c.id)"
                ><Check v-if="draft.cats.includes(c.id)" class="size-4" />{{ c.name }}</button>
                <span class="flex h-9 items-center rounded-full bg-secondary pl-3.5 pr-1 focus-within:ring-2 focus-within:ring-ring">
                  <input v-model="newCat" maxlength="30" class="w-24 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" placeholder="หมวดใหม่" aria-label="ชื่อหมวดใหม่" @keydown.enter.prevent="!$event.isComposing && makeCat()">
                  <button type="button" class="grid size-7 place-items-center rounded-full text-link outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40" :disabled="!newCat.trim()" aria-label="เพิ่มหมวด" @click="makeCat"><Plus class="size-4.5" /></button>
                </span>
              </div>
            </fieldset>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-2 border-t border-border/70 p-3">
          <Button v-if="title" type="button" variant="ghost" class="rounded-xl text-destructive" @click="del">เอาออกจากชั้น</Button>
          <Button v-else type="button" variant="ghost" class="rounded-xl text-link" @click="step = 'search'">กลับไปค้น</Button>
          <Button type="submit" class="ml-auto h-10 rounded-xl px-6 text-[16px]" :disabled="!shownName || busy"><LoaderCircle v-if="busy" class="animate-spin" />{{ title ? 'บันทึก' : 'เก็บเข้าชั้น' }}</Button>
        </div>
      </form>
      <input ref="picker" type="file" accept="image/*" class="hidden" @change="onPick">
    </DialogContent>
  </Dialog>
</template>
