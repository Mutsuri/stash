import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend } from '../tools/mock-backend.mjs'

const id = (n: number) => `item-${String(n).padStart(6, '0')}`
let b: ReturnType<typeof createBackend>
beforeEach(() => {
  b = createBackend()
})

describe('Apps Script', () => {
  it('รหัสลับผิดเข้าไม่ได้ และไม่คืนข้อมูล', () => {
    expect(b.post({ op: 'hello', secret: 'x' })).toEqual({ ok: false, code: 'secret', error: 'รหัสลับไม่ตรง' })
    expect(b.post({ op: 'toString' }).ok).toBe(false)
  })
  it('ตั้งกุญแจได้ครั้งเดียว', () => {
    expect(b.post({ op: 'init', keyring: { a: 1 } }).created).toBe(true)
    const again = b.post({ op: 'init', keyring: { a: 2 } })
    expect(again.created).toBe(false)
    expect(again.keyring).toEqual({ a: 1 })
  })
  it('ส่งเฉพาะของที่เปลี่ยน', () => {
    const r = b.post({ op: 'sync', since: 0, changes: [{ id: id(1), base: 0, data: 'v1.a' }, { id: id(2), base: 0, data: 'v1.b' }] })
    expect(r.accepted).toEqual([{ id: id(1), rev: 1 }, { id: id(2), rev: 2 }])
    expect(r.rev).toBe(2)
    expect(b.post({ op: 'sync', since: 2 }).rows).toEqual([])
    expect(b.post({ op: 'sync', since: 1 }).rows.map((x: { id: string }) => x.id)).toEqual([id(2)])
  })
  it('แก้ชนกัน: คนที่ต่อจากรุ่นเก่าไม่ถูกรับ และได้รุ่นใหม่กลับไป', () => {
    b.post({ op: 'sync', since: 0, changes: [{ id: id(1), base: 0, data: 'v1.a' }] })
    b.post({ op: 'sync', since: 1, changes: [{ id: id(1), base: 1, data: 'v1.b' }] })
    const r = b.post({ op: 'sync', since: 1, changes: [{ id: id(1), base: 1, data: 'v1.c' }] })
    expect(r.accepted).toEqual([])
    expect(r.rows).toEqual([{ id: id(1), rev: 2, deleted: false, data: 'v1.b' }])
  })
  it('ลบแล้วไม่เหลือเนื้อหา', () => {
    b.post({ op: 'sync', since: 0, changes: [{ id: id(1), base: 0, data: 'v1.a' }] })
    const r = b.post({ op: 'sync', since: 1, changes: [{ id: id(1), base: 1, deleted: true }] })
    expect(r.rows).toEqual([{ id: id(1), rev: 2, deleted: true, data: '' }])
    expect(JSON.stringify(b.sheets.get('items').cells)).not.toContain('v1.a')
  })
  it('เกิน 1000 แถวและแบ่งหน้าได้ครบ', () => {
    for (let k = 0; k < 30; k++) b.post({ op: 'sync', since: 1e9, changes: Array.from({ length: 40 }, (_, i) => ({ id: id(k * 40 + i), base: 0, data: 'v1.x' })) })
    const seen = new Set()
    let since = 0
    for (let i = 0; i < 10; i++) {
      const r = b.post({ op: 'sync', since })
      r.rows.forEach((x: { id: string }) => seen.add(x.id))
      since = r.rev
      if (!r.more) break
    }
    expect(seen.size).toBe(1200)
    expect(since).toBe(1200)
  })
  it('ไฟล์ไปกลับตรงกัน ส่งซ้ำไม่สร้างซ้ำ ทิ้งแล้วหาไม่เจอ', () => {
    const data = Buffer.from([0, 255, 7, 128]).toString('base64')
    b.post({ op: 'putFile', id: id(1), data })
    b.post({ op: 'putFile', id: id(1), data })
    expect([...b.drive.values()].filter((f) => f.bytes).length).toBe(1)
    expect(b.post({ op: 'getFile', id: id(1) }).data).toBe(data)
    b.post({ op: 'dropFiles', ids: [id(1)] })
    expect(b.post({ op: 'getFile', id: id(1) }).missing).toBe(true)
    expect(b.post({ op: 'getFile', id: '=HACK()xx' }).ok).toBe(false)
  })
})
