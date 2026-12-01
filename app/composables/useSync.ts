// เก็บรายการแบบเข้ารหัสในเครื่อง แล้วซิงก์เฉพาะที่เปลี่ยนกับ Apps Script
import { clear, createStore, del, entries, get, set, setMany } from 'idb-keyval'
import { ApiError, call, type Row } from '@/lib/api'
import { open, seal } from '@/lib/crypto'
import { useNotes } from '@/composables/useNotes'
import { useProfile } from '@/composables/useProfile'
import { useShelf } from '@/composables/useShelf'
import { useSecrets } from '@/composables/useSecrets'

interface LocalRow {
  rev: number
  data: string
  /** แก้ในเครื่องแล้วยังไม่ได้ส่ง */
  dirty: boolean
  deleted?: boolean
}
interface Body {
  updatedAt: number
}

const MAX_DATA = 45_000
const BATCH = 40
const POLL = 10_000
const POLL_IDLE = 60_000
const IDLE_AFTER = 5 * 60_000

const sync = reactive({ status: 'idle' as 'idle' | 'syncing' | 'error', error: '', lastAt: 0, pending: 0 })
const rows = new Map<string, LocalRow>()
let since = 0
let started = false
let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
let again = false
let lastActive = Date.now()
// การแก้แต่ละครั้งเข้ารหัสทีละอันตามลำดับ
let queue: Promise<unknown> = Promise.resolve()

type Listener = {
  apply: (id: string, body: unknown) => void
  remove: (id: string) => void
  /** ไฟล์ที่รายการนี้ใช้ */
  filesOf: (id: string) => string[]
  /** ไฟล์ทั้งหมดที่ยังมีรายการใช้อยู่ */
  allFiles: () => string[]
}
// แยกตามชนิดข้อมูล (msg, note, …)
const listeners = new Map<string, Listener>()
const listener = {
  apply: (id: string, body: unknown) => listeners.get((body as { t?: string }).t ?? '')?.apply(id, body),
  remove: (id: string) => listeners.forEach((l) => l.remove(id)),
  filesOf: (id: string) => [...listeners.values()].flatMap((l) => l.filesOf(id)),
}

let rowDb: ReturnType<typeof createStore> | null = null
let metaDb: ReturnType<typeof createStore> | null = null
const rdb = () => (rowDb ??= createStore('stash-rows', 'rows'))
const mdb = () => (metaDb ??= createStore('stash-meta', 'kv'))

const countPending = () => (sync.pending = [...rows.values()].filter((r) => r.dirty).length)

async function load() {
  since = (await get<number>('since', mdb())) ?? 0
  for (const [id, r] of await entries<string, LocalRow>(rdb())) {
    rows.set(id, r)
    if (r.deleted) continue
    try {
      listener.apply(id, await open(vaultKey(), id, r.data))
    } catch (err) {
      console.error('เปิดรายการไม่ได้', id, err)
    }
  }
  countPending()
}

async function applyRemote(r: Row) {
  const mine = rows.get(r.id)
  if (mine && mine.rev >= r.rev) return
  let body: Body | null = null
  if (!r.deleted) {
    try {
      body = await open<Body>(vaultKey(), r.id, r.data)
    } catch (err) {
      // ข้อมูลถูกแก้นอกแอปหรือเสีย ข้ามแถวนี้ไป ไม่ให้ทั้งระบบหยุด
      console.error('เปิดรายการไม่ได้', r.id, err)
      return
    }
  }
  if (mine?.dirty && !mine.deleted && body) {
    const local = await open<Body>(vaultKey(), r.id, mine.data)
    if (local.updatedAt > body.updatedAt) {
      // ของเราใหม่กว่า ส่งทับโดยต่อจากรุ่นล่าสุด
      const next = { ...mine, rev: r.rev }
      rows.set(r.id, next)
      await set(r.id, next, rdb())
      return
    }
  }
  const next: LocalRow = { rev: r.rev, data: r.data, dirty: false, deleted: r.deleted || undefined }
  rows.set(r.id, next)
  await set(r.id, next, rdb())
  if (body) listener.apply(r.id, body)
  else listener.remove(r.id)
}

async function round(): Promise<boolean> {
  const waiting = await useFiles().pushPending()
  const batch = [...rows]
    .filter(([id, r]) => r.dirty && (r.deleted || !listener.filesOf(id).some((f) => waiting.has(f))))
    .slice(0, BATCH)
    .map(([id, r]) => ({ id, base: r.rev, deleted: Boolean(r.deleted), data: r.deleted ? '' : r.data }))

  const res = await call<{ accepted: { id: string; rev: number }[]; rows: Row[]; rev: number; more: boolean }>(vaultConn(), 'sync', { since, changes: batch })

  const sent = new Map(batch.map((b) => [b.id, b]))
  for (const a of res.accepted) {
    const cur = rows.get(a.id)
    const s = sent.get(a.id)
    if (!cur || !s) continue
    const same = Boolean(cur.deleted) === s.deleted && (s.deleted || cur.data === s.data)
    const next = { ...cur, rev: a.rev, dirty: !same }
    rows.set(a.id, next)
    await set(a.id, next, rdb())
  }
  for (const r of res.rows) await applyRemote(r)
  since = res.rev
  await set('since', since, mdb())
  countPending()
  const left = [...rows].some(([id, r]) => r.dirty && (r.deleted || !listener.filesOf(id).some((f) => waiting.has(f))))
  return res.more || left
}

async function run() {
  await queue
  sync.status = 'syncing'
  try {
    for (let i = 0; i < 25 && (await round()); i++);
    sync.status = 'idle'
    sync.error = useFiles().uploadError()
    if (sync.error) sync.status = 'error'
    sync.lastAt = Date.now()
  } catch (err) {
    sync.status = 'error'
    sync.error = err instanceof ApiError && err.code === 'secret' ? 'รหัสลับถูกเปลี่ยนแล้ว ใส่รหัสใหม่ในตั้งค่า' : err instanceof Error ? err.message : String(err)
    if (!(err instanceof ApiError)) console.error(err)
  }
}

async function syncNow(): Promise<void> {
  if (!started) return
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      // เปิดหลายแท็บ: ซิงก์ทีละแท็บ
      if (navigator.locks) await navigator.locks.request('stash-sync', run)
      else await run()
    } while (again && sync.status !== 'error')
  })()
  try {
    await running
  } finally {
    running = null
    plan()
  }
}

function plan(ms?: number) {
  clearTimeout(timer)
  if (!started || document.visibilityState !== 'visible') return
  timer = setTimeout(syncNow, ms ?? (Date.now() - lastActive > IDLE_AFTER ? POLL_IDLE : POLL))
}

function wake() {
  const idle = Date.now() - lastActive > IDLE_AFTER
  lastActive = Date.now()
  if (idle) plan(0)
}

export function useSync() {
  return {
    sync: readonly(sync),
    syncNow,
    listen(type: string, l: Listener) {
      listeners.set(type, l)
    },
    /** เคยบันทึกแล้วหรือยัง */
    known: (id: string) => rows.has(id),
    filesInUse: () => new Set([...listeners.values()].flatMap((l) => l.allFiles())),

    async start() {
      if (started) return
      useStash().attach()
      useNotes().attach()
      useSecrets().attach()
      useProfile().attach()
      useShelf().attach()
      await load()
      await useSecrets().resume()
      await useFiles().loadPending()
      started = true
      document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? syncNow() : plan()))
      window.addEventListener('online', () => syncNow())
      for (const e of ['pointerdown', 'keydown'] as const) window.addEventListener(e, wake, { passive: true })
      syncNow()
    },
    stop() {
      started = false
      clearTimeout(timer)
    },

    /** บันทึกการแก้ไขลงเครื่อง แล้วนัดส่ง */
    change(id: string, body: Body): Promise<void> {
      const copy = JSON.parse(JSON.stringify(body)) as Body
      const job = queue.then(async () => {
        const data = await seal(vaultKey(), id, copy)
        if (data.length > MAX_DATA) throw new Error('ข้อความยาวเกินไป แบ่งฝากหลายชิ้นนะ')
        const next: LocalRow = { rev: rows.get(id)?.rev ?? 0, data, dirty: true }
        rows.set(id, next)
        await set(id, next, rdb())
        countPending()
        plan(600)
      })
      queue = job.catch(() => {})
      return job
    },

    /** ลบถาวร (ใช้ตอนพ้นถังขยะ 30 วัน) */
    purge(ids: string[]): Promise<void> {
      const job = queue.then(async () => {
        for (const id of ids) rows.set(id, { rev: rows.get(id)?.rev ?? 0, data: '', dirty: true, deleted: true })
        await setMany(ids.map((id) => [id, rows.get(id)!]), rdb())
        plan(600)
      })
      queue = job.catch(() => {})
      return job
    },

    async wipe() {
      rows.clear()
      await clear(rdb())
      await del('since', mdb())
      await clear(mdb())
    },
  }
}
