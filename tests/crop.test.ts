import { describe, expect, it } from 'vitest'
import { clampView, cropOf, startView, zoomAt } from '../app/lib/crop'

describe('ครอบรูปโปรไฟล์', () => {
  it('เริ่มที่กลางรูป ใช้ด้านสั้นเต็ม', () => {
    expect(cropOf(startView(1000, 500, 256))).toEqual({ x: 250, y: 0, side: 500 })
    expect(cropOf(startView(400, 1000, 256))).toEqual({ x: 0, y: 300, side: 400 })
  })
  it('เลื่อนเกินขอบไม่ได้', () => {
    const v = startView(1000, 500, 256)
    expect(cropOf(clampView({ ...v, x: 9999, y: 50 }))).toEqual({ x: 0, y: 0, side: 500 })
    expect(cropOf(clampView({ ...v, x: -9999, y: -50 }))).toEqual({ x: 500, y: 0, side: 500 })
  })
  it('ซูมแล้วจุดใต้เมาส์อยู่ที่เดิม และไม่เกินขีดจำกัด', () => {
    const v = startView(1000, 1000, 250)
    const z = zoomAt(v, 2, 125, 125)
    expect(cropOf(z)).toEqual({ x: 250, y: 250, side: 500 })
    expect(cropOf(zoomAt(v, 2, 0, 0))).toEqual({ x: 0, y: 0, side: 500 })
    expect(zoomAt(v, 99, 0, 0).zoom).toBe(5)
    expect(cropOf(zoomAt(z, 0.1, 125, 125))).toEqual({ x: 0, y: 0, side: 1000 })
  })
})
