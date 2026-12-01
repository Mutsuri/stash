// เข้ารหัสทุกอย่างในเครื่องก่อนส่งออก
// กุญแจข้อมูล (DEK) สุ่มครั้งเดียว แล้วห่อด้วยรหัสพุดดิ้ง (Argon2id) ลืมรหัส = เปิดไม่ได้
import { argon2id } from 'hash-wasm'

type Bytes = Uint8Array<ArrayBuffer>
const enc = new TextEncoder()
const dec = new TextDecoder()

export interface Keyring {
  v: 1
  kdf: { salt: string; m: number; t: number; p: number }
  byPass: string
}

const KDF = { m: 65536, t: 3, p: 1 }

export function toB64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
export function fromB64(s: string): Bytes {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
const toUrl = (b: Uint8Array) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromUrl = (s: string) => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'))
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))

export async function sealBytes(key: CryptoKey, aad: string, data: BufferSource): Promise<Bytes> {
  const iv = random(12)
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, data))
  const out = new Uint8Array(12 + ct.length)
  out.set(iv)
  out.set(ct, 12)
  return out
}
export async function openBytes(key: CryptoKey, aad: string, box: Uint8Array): Promise<ArrayBuffer> {
  const b = new Uint8Array(box)
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(aad) }, key, b.subarray(12))
}

// นำหน้าด้วย v1. กันชีตตีความเป็นสูตร
export async function seal(key: CryptoKey, aad: string, value: unknown): Promise<string> {
  return `v1.${toUrl(await sealBytes(key, aad, enc.encode(JSON.stringify(value))))}`
}
export async function open<T>(key: CryptoKey, aad: string, text: string): Promise<T> {
  if (!text.startsWith('v1.')) throw new Error('รูปแบบข้อมูลไม่ถูกต้อง')
  return JSON.parse(dec.decode(await openBytes(key, aad, fromUrl(text.slice(3)))))
}

const importDek = (raw: Bytes) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])

async function passKey(pass: string, kdf: Keyring['kdf']): Promise<CryptoKey> {
  // กันค่าจากเซิร์ฟเวอร์ที่อ่อนหรือหนักผิดปกติ
  if (kdf.m < 19456 || kdf.m > 262144 || kdf.t < 1 || kdf.t > 10 || kdf.p !== 1) throw new Error('ค่ากุญแจไม่ถูกต้อง')
  const raw = await argon2id({
    password: pass.normalize('NFKC'),
    salt: fromUrl(kdf.salt),
    memorySize: kdf.m,
    iterations: kdf.t,
    parallelism: kdf.p,
    hashLength: 32,
    outputType: 'binary',
  })
  return importDek(new Uint8Array(raw))
}

export async function createKeyring(pass: string) {
  const raw = random(32)
  const kdf = { ...KDF, salt: toUrl(random(16)) }
  const keyring: Keyring = {
    v: 1,
    kdf,
    byPass: toUrl(await sealBytes(await passKey(pass, kdf), 'dek:pass', raw)),
  }
  const dek = await importDek(raw)
  raw.fill(0)
  return { keyring, dek }
}

/** รหัสผิดจะ throw */
export async function openKeyring(k: Keyring, pass: string): Promise<CryptoKey> {
  return importDek(new Uint8Array(await openBytes(await passKey(pass, k.kdf), 'dek:pass', fromUrl(k.byPass))))
}

// ---------- ตู้รหัส: กุญแจอีกดอก เปิดด้วยรหัสหลัก ----------

export interface Lock {
  kid: string
  kdf: Keyring['kdf']
  box: string
}

async function wrapLock(kid: string, raw: Bytes, pass: string): Promise<Lock> {
  const kdf = { ...KDF, salt: toUrl(random(16)) }
  return { kid, kdf, box: toUrl(await sealBytes(await passKey(pass, kdf), `lock:${kid}`, raw)) }
}
const unwrapLock = async (l: Lock, pass: string) => new Uint8Array(await openBytes(await passKey(pass, l.kdf), `lock:${l.kid}`, fromUrl(l.box)))

export async function createLock(pass: string) {
  const raw = random(32)
  const lock = await wrapLock(crypto.randomUUID(), raw, pass)
  const key = await importDek(raw)
  raw.fill(0)
  return { lock, key }
}
/** รหัสผิดจะ throw */
export async function openLock(l: Lock, pass: string): Promise<CryptoKey> {
  const raw = await unwrapLock(l, pass)
  const key = await importDek(raw)
  raw.fill(0)
  return key
}
/** เปลี่ยนรหัสหลัก กุญแจดอกเดิม ของในตู้ไม่ต้องเข้ารหัสใหม่ */
export async function changeLock(l: Lock, old: string, next: string): Promise<Lock> {
  const raw = await unwrapLock(l, old)
  const made = await wrapLock(l.kid, raw, next)
  raw.fill(0)
  return made
}
