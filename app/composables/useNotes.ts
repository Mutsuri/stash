// โน๊ต: แก้ได้เรื่อย ๆ บันทึกเองหลังหยุดพิมพ์ (ถอดรหัสแล้วอยู่ในหน่วยความจำเท่านั้น)
import type { StashImage } from '@/composables/useStash'

export interface CheckItem {
  id: string
  text: string
  done: boolean
}
interface NoteBody {
  t: 'note'
  title: string
  text: string
  checks: CheckItem[]
  images: StashImage[]
  pinned: boolean
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
export type Note = NoteBody & { id: string }

const SAVE_AFTER = 700
const TRASH_MS = 30 * 24 * 60 * 60_000

const state = reactive({
  notes: [] as Note[],
  openId: null as string | null,
  /** โน๊ตที่แก้แล้วยังไม่ได้บันทึกลงเครื่อง */
  saving: {} as Record<string, boolean>,
  errors: {} as Record<string, string>,
})
const timers = new Map<string, ReturnType<typeof setTimeout>>()

const find = (id: string | null) => state.notes.find((x) => x.id === id)
const filesOf = (x: Note) => x.images.flatMap((i) => (i.thumb ? [i.file, i.thumb] : [i.file]))
const isEmpty = (x: Note) => !x.title.trim() && !x.text.trim() && !x.images.length && !x.checks.some((c) => c.text.trim())

async function flush(id: string) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  const x = find(id)
  if (!x || !state.saving[id]) return
  const stamp = Math.max(Date.now(), x.updatedAt + 1)
  x.updatedAt = stamp
  const { id: _, ...body } = x
  try {
    await useSync().change(id, body)
    delete state.errors[id]
    // ระหว่างบันทึกมีการพิมพ์ต่อ ตัวตั้งเวลาใหม่จะบันทึกอีกรอบ
    if (!timers.has(id)) delete state.saving[id]
  } catch (err) {
    state.errors[id] = err instanceof Error ? err.message : 'บันทึกไม่ได้'
  }
}

function touch(id: string) {
  state.saving[id] = true
  clearTimeout(timers.get(id))
  timers.set(id, setTimeout(() => flush(id), SAVE_AFTER))
}

function flushAll() {
  for (const id of Object.keys(state.saving)) flush(id)
}

let wired = false

export function useNotes() {
  /** ออกจากโน๊ต: บันทึกทันที โน๊ตเปล่าที่ยังไม่เคยเขียนทิ้งไป */
  function leave() {
    const x = find(state.openId)
    if (!x) return
    if (isEmpty(x) && !useSync().known(x.id)) {
      clearTimeout(timers.get(x.id))
      timers.delete(x.id)
      delete state.saving[x.id]
      state.notes.splice(state.notes.indexOf(x), 1)
    } else if (state.saving[x.id]) flush(x.id)
  }

  function create(from?: { text: string; images?: StashImage[] }): string {
    const now = Date.now()
    const id = crypto.randomUUID()
    state.notes.push({
      t: 'note', id, title: '', text: from?.text ?? '', checks: [], images: from?.images?.map((i) => ({ ...i })) ?? [], pinned: false, createdAt: now, updatedAt: now,
    })
    if (from) {
      state.saving[id] = true
      flush(id)
    }
    return id
  }

  const api = {
    state,
    notes: computed(() => state.notes.filter((x) => !x.deletedAt).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)),
    trash: computed(() => state.notes.filter((x) => x.deletedAt)),
    current: computed(() => {
      const x = find(state.openId)
      return x && !x.deletedAt ? x : undefined
    }),
    isEmpty,
    touch,
    leave,
    create,

    attach() {
      useSync().listen('note', {
        apply(id, body) {
          // กำลังพิมพ์อยู่ ไม่ให้ของจากเครื่องอื่นมาทับกลางคัน
          if (state.saving[id]) return
          const next = { ...(body as NoteBody), id }
          const i = state.notes.findIndex((x) => x.id === id)
          if (i < 0) state.notes.push(next)
          else Object.assign(state.notes[i]!, next, { deletedAt: next.deletedAt })
        },
        remove(id) {
          const i = state.notes.findIndex((x) => x.id === id)
          if (i >= 0) state.notes.splice(i, 1)
          if (state.openId === id) state.openId = null
        },
        filesOf: (id) => {
          const x = find(id)
          return x ? filesOf(x) : []
        },
        allFiles: () => state.notes.flatMap(filesOf),
      })
      if (wired) return
      wired = true
      document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushAll())
      window.addEventListener('pagehide', flushAll)
    },

    open(id: string | null) {
      if (state.openId !== id) leave()
      state.openId = id
    },
    remove(id: string) {
      const x = find(id)
      if (!x) return
      if (state.openId === id) state.openId = null
      x.deletedAt = Date.now()
      state.saving[id] = true
      flush(id)
    },
    restore(id: string) {
      const x = find(id)
      if (!x) return
      x.deletedAt = undefined
      state.saving[id] = true
      flush(id)
    },
    /** ลบถาวร */
    async destroy(ids: string[]) {
      const old = state.notes.filter((x) => ids.includes(x.id))
      if (!old.length) return
      for (const id of ids) {
        clearTimeout(timers.get(id))
        timers.delete(id)
        delete state.saving[id]
        delete state.errors[id]
        if (state.openId === id) state.openId = null
      }
      await useSync().purge(ids)
      const files = old.flatMap(filesOf)
      state.notes = state.notes.filter((x) => !ids.includes(x.id))
      await useFiles().dropUnused(files)
    },
    async purgeOld() {
      await api.destroy(state.notes.filter((x) => x.deletedAt && x.deletedAt < Date.now() - TRASH_MS).map((x) => x.id))
    },
  }
  return api
}
