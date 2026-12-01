// รูปแบบเข้ารหัส: เก็บในเครื่อง ส่งขึ้น Drive และโหลดกลับเมื่อจะดู
import { clear, createStore, del, get, keys, set } from 'idb-keyval'
import { ApiError, call } from '@/lib/api'
import { fromB64, openBytes, sealBytes, toB64 } from '@/lib/crypto'

const urls = new Map<string, string>()
const loading = new Map<string, Promise<string>>()
const pending = new Set<string>()
let lastError = ''

let fileDb: ReturnType<typeof createStore> | null = null
let upDb: ReturnType<typeof createStore> | null = null
const fdb = () => (fileDb ??= createStore('stash-files', 'files'))
const udb = () => (upDb ??= createStore('stash-uploads', 'ids'))

// โหลดพร้อมกันไม่เกิน 3 ไฟล์
let active = 0
const waitingSlots: (() => void)[] = []
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 3) await new Promise<void>((r) => waitingSlots.push(r))
  active++
  try {
    return await fn()
  } finally {
    active--
    waitingSlots.shift()?.()
  }
}

async function fetchUrl(id: string, type: string): Promise<string> {
  let box = await get<Uint8Array>(id, fdb())
  if (!box) {
    const res = await slot(() => call<{ data?: string; missing?: boolean }>(vaultConn(), 'getFile', { id }, 120_000))
    if (!res.data) throw new Error('ไม่พบรูปใน Drive')
    box = fromB64(res.data)
    await set(id, box, fdb())
  }
  const plain = await openBytes(vaultKey(), `file:${id}`, box)
  return URL.createObjectURL(new Blob([plain], { type: type.startsWith('image/') ? type : 'application/octet-stream' }))
}

export function useFiles() {
  return {
    /** เข้ารหัสแล้วเก็บในเครื่อง รอส่งขึ้น Drive */
    async put(blob: Blob): Promise<string> {
      const id = crypto.randomUUID()
      const box = await sealBytes(vaultKey(), `file:${id}`, await blob.arrayBuffer())
      await set(id, box, fdb())
      await set(id, 1, udb())
      pending.add(id)
      urls.set(id, URL.createObjectURL(blob))
      return id
    },

    url(id: string, type: string): Promise<string> {
      const ready = urls.get(id)
      if (ready) return Promise.resolve(ready)
      let job = loading.get(id)
      if (!job) {
        job = fetchUrl(id, type)
          .then((u) => {
            urls.set(id, u)
            return u
          })
          .finally(() => loading.delete(id))
        loading.set(id, job)
      }
      return job
    },

    async loadPending() {
      for (const id of await keys<string>(udb())) pending.add(id)
    },

    /** ส่งไฟล์ที่ค้าง คืนไฟล์ที่ยังส่งไม่ได้ */
    async pushPending(): Promise<Set<string>> {
      lastError = ''
      for (const id of [...pending]) {
        const box = await get<Uint8Array>(id, fdb())
        try {
          if (box) await call(vaultConn(), 'putFile', { id, data: toB64(box) }, 180_000)
          await del(id, udb())
          pending.delete(id)
        } catch (err) {
          // เน็ตหรือรหัสลับมีปัญหา หยุดทั้งรอบ ปัญหาเฉพาะไฟล์ข้ามไปส่งอย่างอื่นก่อน
          if (err instanceof ApiError && (err.code === 'network' || err.code === 'secret')) throw err
          lastError = err instanceof Error ? `ส่งรูปไม่ได้: ${err.message}` : 'ส่งรูปไม่ได้'
        }
      }
      return pending
    },
    uploadError: () => lastError,

    /** ลบเฉพาะไฟล์ที่ไม่มีข้อความหรือโน๊ตไหนใช้แล้ว */
    async dropUnused(ids: string[]) {
      const used = useSync().filesInUse()
      await this.drop(ids.filter((id) => !used.has(id)))
    },

    async drop(ids: string[]) {
      for (const id of ids) {
        const u = urls.get(id)
        if (u) URL.revokeObjectURL(u)
        urls.delete(id)
        pending.delete(id)
        await del(id, fdb())
        await del(id, udb())
      }
      if (ids.length) await call(vaultConn(), 'dropFiles', { ids })
    },

    async wipe() {
      await clear(fdb())
      await clear(udb())
    },
  }
}
