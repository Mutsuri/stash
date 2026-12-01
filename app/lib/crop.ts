// คำนวณการเลื่อน/ซูมรูปในกรอบจัตุรัส รูปต้องคลุมกรอบเสมอ
export interface View {
  /** ขนาดรูปจริง */
  w: number
  h: number
  /** ขนาดกรอบบนจอ */
  box: number
  zoom: number
  /** มุมซ้ายบนของรูปเทียบกับกรอบ */
  x: number
  y: number
}
export interface Crop {
  x: number
  y: number
  side: number
}

export const MAX_ZOOM = 5
export const scaleOf = (v: View) => (v.box / Math.min(v.w, v.h)) * v.zoom
const between = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function clampView(v: View): View {
  const zoom = between(v.zoom, 1, MAX_ZOOM)
  const s = scaleOf({ ...v, zoom })
  return { ...v, zoom, x: between(v.x, v.box - v.w * s, 0), y: between(v.y, v.box - v.h * s, 0) }
}
/** เริ่มที่กลางรูป */
export function startView(w: number, h: number, box: number): View {
  const s = box / Math.min(w, h)
  return { w, h, box, zoom: 1, x: (box - w * s) / 2, y: (box - h * s) / 2 }
}
/** ซูมโดยจุด (px, py) ในกรอบอยู่กับที่ */
export function zoomAt(v: View, zoom: number, px: number, py: number): View {
  const z = between(zoom, 1, MAX_ZOOM)
  const k = z / v.zoom
  return clampView({ ...v, zoom: z, x: px - (px - v.x) * k, y: py - (py - v.y) * k })
}
/** ส่วนของรูปจริงที่อยู่ในกรอบ */
export function cropOf(v: View): Crop {
  const s = scaleOf(v)
  const side = v.box / s
  return { x: between(-v.x / s, 0, v.w - side), y: between(-v.y / s, 0, v.h - side), side }
}
