// ชั้นเก็บเรื่อง: ปก ชื่อ และหมวดหมู่ที่ตั้งเอง
import { namesOf } from '@/lib/titles'
import { fetchStarts } from '@/lib/anilist'
import type { StashImage } from '@/composables/useStash'

export type Shelf = 'books' | 'anime'

interface TitleBody {
  t: 'title'
  shelf: Shelf
  /** ชื่อหลัก (ไทยก่อน ไม่มีใช้ญี่ปุ่น) */
  name: string
  th?: string
  jp?: string
  aliases: string[]
  anilistId?: number
  /** ปกจาก AniList */
  coverUrl?: string
  /** ปกที่ใส่เอง (เข้ารหัส) ใช้ก่อนปกจาก AniList */
  cover?: StashImage
  info?: string
  /** วันเริ่มฉาย/ตีพิมพ์ ปปปปดดวว จาก AniList (0 = ไม่รู้) */
  start?: number
  cats: string[]
  link: string
  note: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
export type Title = TitleBody & { id: string }
export type TitleInput = Omit<TitleBody, 't' | 'shelf' | 'createdAt' | 'updatedAt' | 'deletedAt'>

interface CatBody {
  t: 'cat'
  shelf: Shelf
  name: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
export type Cat = CatBody & { id: string }

const TRASH_MS = 30 * 24 * 60 * 60_000
let filling = false

const state = reactive({
  titles: [] as Title[],
  cats: [] as Cat[],
  /** คำที่ส่งมาจากแชท ให้เปิดหน้าเพิ่มพร้อมค้นคำนี้ */
  wanted: null as string | null,
  /** เรื่องที่เปิดดูอยู่ */
  openId: null as string | null,
})

const filesOf = (x: Title) => (x.cover ? (x.cover.thumb ? [x.cover.file, x.cover.thumb] : [x.cover.file]) : [])
const later = (old = 0) => Math.max(Date.now(), old + 1)

function upsert<T extends { id: string }>(list: T[], next: T) {
  const i = list.findIndex((x) => x.id === next.id)
  if (i < 0) list.push(next)
  else list[i] = next
}
function drop<T extends { id: string }>(list: T[], id: string) {
  const i = list.findIndex((x) => x.id === id)
  if (i >= 0) list.splice(i, 1)
}
async function saveTitle(x: Title) {
  upsert(state.titles, x)
  const { id, ...body } = x
  await useSync().change(id, body)
}
async function saveCat(x: Cat) {
  upsert(state.cats, x)
  const { id, ...body } = x
  await useSync().change(id, body)
}

export function useShelf() {
  const api = {
    state,
    titlesOf: (shelf: Shelf) => state.titles.filter((x) => x.shelf === shelf && !x.deletedAt),
    catsOf: (shelf: Shelf) => state.cats.filter((x) => x.shelf === shelf && !x.deletedAt).sort((a, b) => a.createdAt - b.createdAt),
    trash: computed(() => state.titles.filter((x) => x.deletedAt)),
    find: (id: string | null) => state.titles.find((x) => x.id === id && !x.deletedAt),

    attach() {
      useSync().listen('title', {
        apply: (id, body) => upsert(state.titles, { ...(body as TitleBody), id }),
        remove: (id) => drop(state.titles, id),
        filesOf: (id) => {
          const x = state.titles.find((t) => t.id === id)
          return x ? filesOf(x) : []
        },
        allFiles: () => state.titles.flatMap(filesOf),
      })
      useSync().listen('cat', {
        apply: (id, body) => upsert(state.cats, { ...(body as CatBody), id }),
        remove: (id) => drop(state.cats, id),
        filesOf: () => [],
        allFiles: () => [],
      })
    },

    /** เรื่องเดียวกันที่อยู่บนชั้นแล้ว */
    same(shelf: Shelf, input: { anilistId?: number; th: string; jp: string }, except?: string) {
      const key = (v: string) => v.trim().toLowerCase()
      const mine = [key(input.th), key(input.jp)].filter(Boolean)
      return state.titles.find((x) => {
        if (x.shelf !== shelf || x.deletedAt || x.id === except) return false
        if (input.anilistId !== undefined && x.anilistId === input.anilistId) return true
        const n = namesOf(x)
        return mine.includes(key(n.th)) || mine.includes(key(n.jp))
      })
    },
    async add(shelf: Shelf, input: TitleInput) {
      const now = Date.now()
      const id = crypto.randomUUID()
      await saveTitle({ ...input, t: 'title', id, shelf, createdAt: now, updatedAt: now })
      return id
    },
    async update(id: string, input: TitleInput) {
      const x = state.titles.find((t) => t.id === id)
      if (!x) return
      const old = filesOf(x)
      await saveTitle({ ...x, ...input, updatedAt: later(x.updatedAt) })
      useFiles().dropUnused(old).catch(console.error)
    },
    /** เติมวันเริ่มให้เรื่องเก่าที่มาจาก AniList ทำครั้งเดียวต่อการเปิดแอป */
    async fillStarts() {
      if (filling) return
      filling = true
      const need = state.titles.filter((t) => t.anilistId !== undefined && t.start === undefined && !t.deletedAt)
      if (!need.length) return
      const starts = await fetchStarts([...new Set(need.map((t) => t.anilistId!))])
      for (const t of need) {
        const cur = state.titles.find((x) => x.id === t.id)
        if (!cur || cur.start !== undefined) continue
        await saveTitle({ ...cur, start: starts.get(cur.anilistId!) ?? 0, updatedAt: later(cur.updatedAt) })
      }
    },
    async remove(id: string) {
      const x = state.titles.find((t) => t.id === id)
      if (x) await saveTitle({ ...x, deletedAt: Date.now(), updatedAt: later(x.updatedAt) })
    },
    async restore(id: string) {
      const x = state.titles.find((t) => t.id === id)
      if (x) await saveTitle({ ...x, deletedAt: undefined, updatedAt: later(x.updatedAt) })
    },

    /** ชื่อซ้ำใช้หมวดเดิม */
    async addCat(shelf: Shelf, name: string): Promise<string> {
      const clean = name.trim()
      const old = state.cats.find((c) => c.shelf === shelf && !c.deletedAt && c.name.toLowerCase() === clean.toLowerCase())
      if (old) return old.id
      const now = Date.now()
      const id = crypto.randomUUID()
      await saveCat({ t: 'cat', id, shelf, name: clean, createdAt: now, updatedAt: now })
      return id
    },
    async renameCat(id: string, name: string) {
      const x = state.cats.find((c) => c.id === id)
      if (x && name.trim()) await saveCat({ ...x, name: name.trim(), updatedAt: later(x.updatedAt) })
    },
    /** เรื่องในหมวดไม่หาย แค่ไม่อยู่ในหมวดนี้แล้ว */
    async removeCat(id: string) {
      const x = state.cats.find((c) => c.id === id)
      if (x) await saveCat({ ...x, deletedAt: Date.now(), updatedAt: later(x.updatedAt) })
    },
    async restoreCat(id: string) {
      const x = state.cats.find((c) => c.id === id)
      if (x) await saveCat({ ...x, deletedAt: undefined, updatedAt: later(x.updatedAt) })
    },

    /** ลบถาวร (เรื่องหรือหมวด) */
    async destroy(ids: string[]) {
      const titles = state.titles.filter((x) => ids.includes(x.id))
      if (!titles.length && !state.cats.some((x) => ids.includes(x.id))) return
      await useSync().purge(ids)
      const files = titles.flatMap(filesOf)
      state.titles = state.titles.filter((x) => !ids.includes(x.id))
      state.cats = state.cats.filter((x) => !ids.includes(x.id))
      await useFiles().dropUnused(files)
    },
    async purgeOld() {
      const old = (x: { id: string; deletedAt?: number }) => Boolean(x.deletedAt && x.deletedAt < Date.now() - TRASH_MS)
      await api.destroy([...state.titles, ...state.cats].filter(old).map((x) => x.id))
    },
  }
  return api
}
