// ตู้รหัส: เข้ารหัสซ้อนอีกชั้นด้วยกุญแจตู้ ซึ่งเปิดได้ด้วยรหัสหลักเท่านั้น
// ใส่รหัสหลักครั้งเดียวต่อเครื่อง แล้วเครื่องจำกุญแจไว้ รหัสที่ถอดแล้วอยู่ในหน่วยความจำเท่านั้น
import { changeLock, createLock, open as openText, openLock, seal, type Lock } from '@/lib/crypto'
import { forgetVaultKey, recallVaultKey, rememberVaultKey } from '@/composables/useVault'

export interface Secret {
  name: string
  login: string
  password: string
  note: string
}
export type Entry = Secret & { id: string; updatedAt: number }

interface LockBody {
  t: 'lock'
  lock: Lock
  updatedAt: number
}
interface SecretBody {
  t: 'secret'
  kid: string
  box: string
  updatedAt: number
  deletedAt?: number
}

const LOCK_ID = 'vaultkey-1'
const TRASH_MS = 30 * 24 * 60 * 60_000

const state = reactive({
  ready: false,
  hasLock: false,
  open: false,
  entries: [] as Entry[],
  openId: null as string | null,
})
let lockBody: LockBody | null = null
let key: CryptoKey | null = null
const boxes = new Map<string, SecretBody>()

function close() {
  key = null
  state.open = false
  state.entries = []
  state.openId = null
}

async function decrypt(id: string) {
  const b = boxes.get(id)
  const k = key
  if (!k || !b) return
  const i = state.entries.findIndex((x) => x.id === id)
  if (b.deletedAt) {
    if (i >= 0) state.entries.splice(i, 1)
    if (state.openId === id) state.openId = null
    return
  }
  try {
    const s = await openText<Secret>(k, `secret:${id}`, b.box)
    // ระหว่างถอดรหัสกุญแจอาจเปลี่ยน หรือมีรุ่นใหม่กว่ามาแทน
    if (key !== k || boxes.get(id) !== b) return
    const next: Entry = { ...s, id, updatedAt: b.updatedAt }
    const at = state.entries.findIndex((x) => x.id === id)
    if (at < 0) state.entries.push(next)
    else state.entries[at] = next
  } catch (err) {
    console.error('เปิดรหัสไม่ได้', id, err)
  }
}

async function enter(k: CryptoKey) {
  key = k
  await Promise.all([...boxes.keys()].map(decrypt))
  if (key !== k) return
  state.open = true
}

async function store(id: string, body: SecretBody) {
  boxes.set(id, body)
  await useSync().change(id, body)
  await decrypt(id)
}

const stamp = (old?: number) => Math.max(Date.now(), (old ?? 0) + 1)

export function useSecrets() {
  return {
    state,
    entries: computed(() => [...state.entries].sort((a, b) => a.name.localeCompare(b.name, 'th'))),
    current: computed(() => state.entries.find((x) => x.id === state.openId)),

    attach() {
      const none = { filesOf: () => [], allFiles: () => [] }
      useSync().listen('lock', {
        ...none,
        apply(_, body) {
          const next = body as LockBody
          if (lockBody && lockBody.lock.kid !== next.lock.kid) {
            close()
            forgetVaultKey()
          }
          lockBody = next
          state.hasLock = true
        },
        remove(id) {
          if (id !== LOCK_ID) return
          lockBody = null
          state.hasLock = false
          close()
          forgetVaultKey()
        },
      })
      useSync().listen('secret', {
        ...none,
        apply(id, body) {
          boxes.set(id, body as SecretBody)
          decrypt(id)
        },
        remove(id) {
          boxes.delete(id)
          const i = state.entries.findIndex((x) => x.id === id)
          if (i >= 0) state.entries.splice(i, 1)
        },
      })
    },

    /** เครื่องนี้เคยใส่รหัสหลักแล้ว: เปิดตู้เลย */
    async resume() {
      try {
        const saved = await recallVaultKey()
        if (saved && lockBody && saved.kid === lockBody.lock.kid) await enter(saved.key)
      } catch (err) {
        console.error(err)
      }
      state.ready = true
    },

    /** ตั้งรหัสหลักครั้งแรก ต้องซิงก์สำเร็จก่อน กันสองเครื่องตั้งชนกัน */
    async create(pass: string) {
      const { sync, syncNow, change } = useSync()
      await syncNow()
      if (sync.status === 'error') throw new Error(`ตั้งตู้ต้องต่อเน็ต: ${sync.error}`)
      if (lockBody) throw new Error('มีเครื่องอื่นตั้งรหัสหลักไปแล้ว ใส่รหัสนั้นแทน')
      const made = await createLock(pass)
      lockBody = { t: 'lock', lock: made.lock, updatedAt: Date.now() }
      await change(LOCK_ID, lockBody)
      state.hasLock = true
      await rememberVaultKey(made.lock.kid, made.key)
      await enter(made.key)
      syncNow()
    },

    async unlock(pass: string) {
      let k: CryptoKey
      try {
        k = await openLock(lockBody!.lock, pass)
      } catch {
        throw new Error('รหัสหลักไม่ถูกต้อง')
      }
      await rememberVaultKey(lockBody!.lock.kid, k)
      await enter(k)
    },

    async changePass(old: string, next: string) {
      let lock: Lock
      try {
        lock = await changeLock(lockBody!.lock, old, next)
      } catch {
        throw new Error('รหัสหลักเดิมไม่ถูกต้อง')
      }
      lockBody = { t: 'lock', lock, updatedAt: stamp(lockBody!.updatedAt) }
      await useSync().change(LOCK_ID, lockBody)
    },

    async save(id: string | null, s: Secret): Promise<string> {
      if (!key || !lockBody) throw new Error('ตู้ยังไม่ได้เปิด')
      const at = id ?? crypto.randomUUID()
      const box = await seal(key, `secret:${at}`, { name: s.name, login: s.login, password: s.password, note: s.note })
      await store(at, { t: 'secret', kid: lockBody.lock.kid, box, updatedAt: stamp(boxes.get(at)?.updatedAt) })
      return at
    },
    async remove(id: string) {
      const b = boxes.get(id)
      if (b) await store(id, { ...b, deletedAt: Date.now(), updatedAt: stamp(b.updatedAt) })
    },
    async restore(id: string) {
      const b = boxes.get(id)
      if (b) await store(id, { t: 'secret', kid: b.kid, box: b.box, updatedAt: stamp(b.updatedAt) })
    },
    async purgeOld() {
      const ids = [...boxes].filter(([, b]) => b.deletedAt && b.deletedAt < Date.now() - TRASH_MS).map(([id]) => id)
      if (!ids.length) return
      await useSync().purge(ids)
      ids.forEach((id) => boxes.delete(id))
    },
  }
}
