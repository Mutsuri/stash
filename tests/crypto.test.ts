import { describe, expect, it } from 'vitest'
import { changeLock, createKeyring, createLock, openLock, open, openBytes, openKeyring, seal, sealBytes } from '../app/lib/crypto'
import { generatePassword } from '../app/lib/password'

describe('ตู้รหัส', () => {
  it('เปิดด้วยรหัสหลักเท่านั้น เปลี่ยนรหัสแล้วรหัสเก่าใช้ไม่ได้ ของเดิมยังเปิดได้', async () => {
    const { lock, key } = await createLock('master one 1')
    const box = await seal(key, 'secret:a', 'p@ss')
    expect(await open(await openLock(lock, 'master one 1'), 'secret:a', box)).toBe('p@ss')
    await expect(openLock(lock, 'wrong')).rejects.toThrow()
    await expect(changeLock(lock, 'wrong', 'x')).rejects.toThrow()
    const next = await changeLock(lock, 'master one 1', 'master two 2')
    await expect(openLock(next, 'master one 1')).rejects.toThrow()
    expect(await open(await openLock(next, 'master two 2'), 'secret:a', box)).toBe('p@ss')
  }, 30_000)
  it('กุญแจ Stash เปิดของในตู้ไม่ได้', async () => {
    const { dek } = await createKeyring('stash pass 1')
    const { key } = await createLock('master one 1')
    await expect(open(dek, 'secret:a', await seal(key, 'secret:a', 'p@ss'))).rejects.toThrow()
  }, 30_000)
})

describe('สุ่มรหัสผ่าน', () => {
  it('ความยาวตรง มีครบทุกชนิด ไม่มีตัวสับสน ไม่ซ้ำ', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const p = generatePassword(16, true)
      expect(p).toHaveLength(16)
      expect(p).toMatch(/[a-z]/)
      expect(p).toMatch(/[A-Z]/)
      expect(p).toMatch(/[2-9]/)
      expect(p).toMatch(/[^A-Za-z0-9]/)
      expect(p).not.toMatch(/[0Oo1lI]/)
      seen.add(p)
    }
    expect(seen.size).toBe(300)
    expect(generatePassword(12, false)).toMatch(/^[A-Za-z0-9]{12}$/)
  })
})

describe('เข้ารหัส', () => {
  it('เปิดด้วยรหัสได้ รหัสผิดเปิดไม่ได้ รองรับอักษรพิเศษ', async () => {
    const { keyring, dek } = await createKeyring('ᴛ ᴇ ꜱ ᴛ ✿ ทดสอบ')
    const box = await seal(dek, 'a', { x: 'ลับ' })
    expect(await open(await openKeyring(keyring, 'ᴛ ᴇ ꜱ ᴛ ✿ ทดสอบ'), 'a', box)).toEqual({ x: 'ลับ' })
    await expect(openKeyring(keyring, 't e s t ✿ ทดสอบ')).rejects.toThrow()
  }, 30_000)
  it('สลับแถวหรือแก้เนื้อหาแล้วเปิดไม่ได้ และเข้ารหัสซ้ำได้ผลไม่เหมือนเดิม', async () => {
    const { dek } = await createKeyring('another password')
    const box = await seal(dek, 'row-1', 'hi')
    expect(box).not.toBe(await seal(dek, 'row-1', 'hi'))
    expect(box.startsWith('v1.')).toBe(true)
    await expect(open(dek, 'row-2', box)).rejects.toThrow()
    const bytes = await sealBytes(dek, 'f', new Uint8Array([1, 2, 3]))
    expect([...new Uint8Array(await openBytes(dek, 'f', bytes))]).toEqual([1, 2, 3])
    bytes[bytes.length - 1]! ^= 1
    await expect(openBytes(dek, 'f', bytes)).rejects.toThrow()
  }, 30_000)
  it('กุญแจข้อมูลดึงค่าออกมาไม่ได้', async () => {
    const { dek } = await createKeyring('another password')
    await expect(crypto.subtle.exportKey('raw', dek)).rejects.toThrow()
  }, 30_000)
})
