// กุญแจและการเชื่อมต่อของเครื่องนี้
// กุญแจเก็บเป็น CryptoKey ที่ดึงค่าออกมาไม่ได้ ส่วนรหัสลับเก็บแบบเข้ารหัส
import { clear, createStore, del, get, set } from 'idb-keyval'
import { call, type Conn } from '@/lib/api'
import { createKeyring, open, openKeyring, seal, type Keyring } from '@/lib/crypto'

export type Phase = 'loading' | 'connect' | 'create' | 'unlock' | 'ready'

const db = () => createStore('stash', 'kv')
const phase = ref<Phase>('loading')
let store: ReturnType<typeof db> | null = null
let dek: CryptoKey | null = null
let conn: Conn | null = null
let keyring: Keyring | null = null
let booted = false

const apiUrl = () => useRuntimeConfig().public.apiUrl
const kv = () => (store ??= db())

async function remember() {
  await set('conn', await seal(dek!, 'conn', { secret: conn!.secret }), kv())
  await set('dek', dek, kv())
}
async function enter() {
  await useSync().start()
  phase.value = 'ready'
}

export function vaultKey(): CryptoKey {
  if (!dek) throw new Error('ยังไม่ได้ปลดล็อก')
  return dek
}
export function vaultConn(): Conn {
  if (!conn) throw new Error('ยังไม่ได้เชื่อมต่อ')
  return conn
}

/** กุญแจตู้รหัสของเครื่องนี้ (ดึงค่าออกมาไม่ได้ ล้างพร้อมการเลิกใช้เครื่อง) */
export const recallVaultKey = () => get<{ kid: string; key: CryptoKey }>('vaultKey', kv())
export const rememberVaultKey = (kid: string, key: CryptoKey) => set('vaultKey', { kid, key }, kv())
export const forgetVaultKey = () => del('vaultKey', kv())

export function useVault() {
  return {
    phase: readonly(phase),

    async boot() {
      if (booted) return
      booted = true
      try {
        const k = await get<CryptoKey>('dek', kv())
        const c = await get<string>('conn', kv())
        if (k && c) {
          conn = { url: apiUrl(), secret: (await open<{ secret: string }>(k, 'conn', c)).secret }
          dek = k
          await enter()
          return
        }
      } catch (err) {
        console.error(err)
      }
      dek = null
      conn = null
      phase.value = 'connect'
    },

    async connect(secret: string) {
      const c = { url: apiUrl(), secret: secret.trim() }
      const res = await call<{ keyring: Keyring | null }>(c, 'hello')
      conn = c
      keyring = res.keyring
      phase.value = keyring ? 'unlock' : 'create'
    },

    /** เครื่องแรก: ตั้งรหัสพุดดิ้ง */
    async create(pass: string) {
      const made = await createKeyring(pass)
      const res = await call<{ keyring: Keyring }>(vaultConn(), 'init', { keyring: made.keyring })
      keyring = res.keyring
      if (res.keyring.byPass !== made.keyring.byPass) {
        phase.value = 'unlock'
        useToast().show('มีเครื่องอื่นตั้งรหัสไปแล้ว ใส่รหัสนั้นแทน')
        return
      }
      dek = made.dek
      await remember()
      await enter()
    },

    async unlock(pass: string) {
      try {
        dek = await openKeyring(keyring!, pass)
      } catch {
        throw new Error('รหัสพุดดิ้งไม่ถูกต้อง')
      }
      await remember()
      await enter()
    },

    back() {
      conn = null
      phase.value = 'connect'
    },

    /** ใช้เชื่อมเครื่องอื่น (ต้องใส่รหัสพุดดิ้งอีกที) */
    secretText: () => vaultConn().secret,

    /** รหัสลับในชีตถูกเปลี่ยน: ตรวจรหัสใหม่ก่อนค่อยจำ ของที่รอส่งยังอยู่ครบ */
    async changeSecret(secret: string) {
      const c = { url: apiUrl(), secret: secret.trim() }
      await call(c, 'hello')
      conn = c
      await remember()
      useSync().syncNow()
    },

    /** ล้างทุกอย่างในเครื่องนี้ ของในชีตยังอยู่ */
    async disconnect() {
      useSync().stop()
      await useSync().wipe()
      await useFiles().wipe()
      await clear(kv())
      location.reload()
    },
  }
}
