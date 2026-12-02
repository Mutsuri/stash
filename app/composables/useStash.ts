// ของที่ฝากไว้ (ถอดรหัสแล้ว อยู่ในหน่วยความจำเท่านั้น)
export type Kind = 'text' | 'image' | 'link'

export interface StashImage {
  /** ไฟล์เต็ม */
  file: string
  /** รูปเล็กสำหรับแชท (JPEG) ไม่มีถ้าเบราว์เซอร์อ่านไฟล์ไม่ได้ */
  thumb: string | null
  name: string
  type: string
  bytes: number
  original: boolean
  /** รูปเคลื่อนไหว (GIF, WebP/PNG ที่ขยับ) */
  animated?: boolean
}

interface MsgBody {
  t: 'msg'
  room: string
  kind: Kind
  text: string
  images?: StashImage[]
  at: number
  pinned: boolean
  /** แก้ข้อความล่าสุดเมื่อ */
  editedAt?: number
  updatedAt: number
  deletedAt?: number
}
export type StashItem = MsgBody & { id: string }

export interface Room {
  id: string
  name: string
}

/** ตัวกรองในแชท: gif คือรูปเคลื่อนไหวทุกชนิด */
export type Filter = Kind | 'all' | 'gif'
// รูปที่ฝากก่อนมีช่อง animated ดูจากชนิดไฟล์
export const isMoving = (i: StashImage) => i.animated ?? i.type === 'image/gif'
export function matches(x: StashItem, f: Filter): boolean {
  if (f === 'all') return true
  if (f === 'gif') return Boolean(x.images?.some(isMoving))
  if (f === 'image') return Boolean(x.images?.some((i) => !isMoving(i)))
  return x.kind === f
}

export const INBOX = 'inbox'
export type View = 'chat' | 'notes' | 'books' | 'anime' | 'vault' | 'trash'

const DAY = 24 * 60 * 60_000
export const TRASH_DAYS = 30
/** เหลืออีกกี่วันก่อนลบทิ้งเอง */
export const daysLeft = (deletedAt: number) => Math.max(0, Math.ceil((deletedAt + TRASH_DAYS * DAY - Date.now()) / DAY))

const state = reactive({
  view: 'chat' as View,
  room: INBOX,
  rooms: [
    { id: INBOX, name: 'ฝากไว้' },
  ] as Room[],
  items: [] as StashItem[],
  /** รายการที่กำลังแก้ข้อความ */
  editing: null as string | null,
})
const live = computed(() => state.items.filter((x) => !x.deletedAt))

const URL_RE = /https?:\/\/[^\s<>"']+/

/** แยกข้อความเป็นท่อน ๆ เพื่อวาดลิงก์โดยไม่ใช้ v-html */
export function splitLinks(text: string) {
  return text.split(/(https?:\/\/[^\s<>"']+)/).filter(Boolean).map((t) => ({ text: t, url: URL_RE.test(t) }))
}

export function firstUrl(text: string): URL | null {
  const m = text.match(URL_RE)
  if (!m) return null
  try {
    return new URL(m[0])
  } catch {
    return null
  }
}

export function formatBytes(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`
}

export function formatTime(t: number) {
  return new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function formatDay(t: number) {
  const diff = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY)
  if (diff === 0) return 'วันนี้'
  if (diff === 1) return 'เมื่อวาน'
  const year = new Date(t).getFullYear() === new Date().getFullYear() ? undefined : '2-digit'
  return new Date(t).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year })
}

const find = (id: string) => state.items.find((x) => x.id === id)
const filesOf = (x: StashItem) => (x.images ?? []).flatMap((i) => (i.thumb ? [i.file, i.thumb] : [i.file]))

async function save(x: StashItem) {
  x.updatedAt = Math.max(Date.now(), (x.updatedAt ?? 0) + 1)
  const { id, ...body } = x
  try {
    await useSync().change(id, body)
  } catch (err) {
    useToast().show(err instanceof Error ? err.message : 'บันทึกไม่ได้')
    throw err
  }
}

export function useStash() {
  const api = {
    state,
    live,
    currentRoom: computed(() => state.rooms.find((r) => r.id === state.room)!),
    roomName: (id: string) => state.rooms.find((r) => r.id === id)?.name ?? '',
    countOf: (id: string) => live.value.filter((x) => x.room === id).length,
    roomItems: computed(() => live.value.filter((x) => x.room === state.room).sort((a, b) => a.at - b.at)),
    trash: computed(() => state.items.filter((x) => x.deletedAt)),
    pins: computed(() => live.value.filter((x) => x.pinned).sort((a, b) => b.at - a.at)),

    /** ต่อกับตัวซิงก์ */
    attach() {
      useSync().listen('msg', {
        apply(id, body) {
          const next = { ...(body as MsgBody), id }
          // ห้องที่ไม่มีแล้ว ให้ไปอยู่ฝากไว้ ของจะได้ไม่หาย
          if (!state.rooms.some((r) => r.id === next.room)) next.room = INBOX
          const i = state.items.findIndex((x) => x.id === id)
          if (i < 0) state.items.push(next)
          else state.items[i] = next
        },
        remove(id) {
          const i = state.items.findIndex((x) => x.id === id)
          if (i >= 0) state.items.splice(i, 1)
        },
        filesOf: (id) => {
          const x = find(id)
          return x ? filesOf(x) : []
        },
        allFiles: () => state.items.flatMap(filesOf),
      })
    },

    openRoom(id: string) {
      state.view = 'chat'
      state.room = id
    },
    async add(input: { text: string; images?: StashImage[] }) {
      const kind: Kind = input.images?.length ? 'image' : URL_RE.test(input.text) ? 'link' : 'text'
      const x: StashItem = { t: 'msg', id: crypto.randomUUID(), room: state.room, kind, text: input.text, images: input.images, at: Date.now(), pinned: false, updatedAt: 0 }
      // เข้ารายการก่อน ตัวซิงก์จะได้รู้ว่าต้องรอไฟล์ไหน
      state.items.push(x)
      try {
        await save(find(x.id)!)
      } catch (err) {
        state.items.splice(state.items.findIndex((i) => i.id === x.id), 1)
        throw err
      }
    },
    /** แก้ข้อความ รายการที่ไม่มีรูปต้องมีข้อความเหลือ */
    async edit(id: string, text: string) {
      const x = find(id)
      if (!x) return
      text = text.trim()
      if (text === x.text) return
      if (!text && !x.images?.length) throw new Error('ข้อความว่างไม่ได้ ถ้าไม่ใช้แล้วให้ลบแทน')
      const before = { text: x.text, kind: x.kind, editedAt: x.editedAt }
      x.text = text
      if (!x.images?.length) x.kind = URL_RE.test(text) ? 'link' : 'text'
      x.editedAt = Date.now()
      try {
        await save(x)
      } catch (err) {
        Object.assign(x, before)
        throw err
      }
    },
    /** ย้ายไปวันอื่น (เวลาในวันคงเดิม) */
    async setDate(id: string, at: number) {
      const x = find(id)
      if (!x || x.at === at) return
      const before = x.at
      x.at = at
      try {
        await save(x)
      } catch (err) {
        x.at = before
        throw err
      }
    },
    async togglePin(id: string) {
      const x = find(id)
      if (!x) return
      x.pinned = !x.pinned
      await save(x)
    },
    async move(id: string, room: string) {
      const x = find(id)
      if (!x) return
      x.room = room
      await save(x)
    },
    /** ย้ายลงถังขยะ */
    async remove(id: string) {
      const x = find(id)
      if (!x) return
      x.deletedAt = Date.now()
      await save(x)
    },
    async restore(id: string) {
      const x = find(id)
      if (!x) return
      x.deletedAt = undefined
      await save(x)
    },
    /** ลบถาวร */
    async destroy(ids: string[]) {
      const old = state.items.filter((x) => ids.includes(x.id))
      if (!old.length) return
      await useSync().purge(ids)
      state.items = state.items.filter((x) => !ids.includes(x.id))
      await useFiles().dropUnused(old.flatMap(filesOf))
    },
    /** ลบถาวรของในถังขยะที่เกิน 30 วัน */
    async purgeOld() {
      await api.destroy(state.items.filter((x) => x.deletedAt && x.deletedAt < Date.now() - TRASH_DAYS * DAY).map((x) => x.id))
    },
  }
  return api
}
