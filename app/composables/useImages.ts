import type { Crop } from '@/lib/crop'

// ย่อรูปในเครื่องก่อนฝาก
export const MAX_ORIGINAL = 20_000_000

export interface Draft {
  file: File
  src: string
}

async function redraw(file: Blob, max: number, quality: number): Promise<Blob | null> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bmp.width * k))
  canvas.height = Math.max(1, Math.round(bmp.height * k))
  const ctx = canvas.getContext('2d')!
  // JPEG ไม่มีพื้นใส
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality))
}

/** GIF และ WebP/PNG แบบเคลื่อนไหว ย่อแล้วจะไม่ขยับ จึงเก็บไฟล์เดิม */
export async function isAnimated(file: Blob): Promise<boolean> {
  if (file.type === 'image/gif') return true
  if (file.type !== 'image/webp' && file.type !== 'image/png') return false
  const head = new TextDecoder('latin1').decode(await file.slice(0, 4096).arrayBuffer())
  if (file.type === 'image/webp') return head.slice(12, 16) === 'VP8X' && head.includes('ANIM')
  const at = head.indexOf('acTL')
  const data = head.indexOf('IDAT')
  return at > 0 && (data < 0 || at < data)
}

/** ด้านยาวสุด 1600px ถ้าย่อแล้วไม่เล็กลงใช้ไฟล์เดิม */
export async function shrink(file: Blob): Promise<Blob> {
  const out = await redraw(file, 1600, 0.82)
  return out && out.size < file.size ? out : file
}

/** เข้ารหัสแล้วเก็บในเครื่อง คืนข้อมูลอ้างอิง เก็บไฟล์ต้นฉบับเสมอ ยกเว้น small (ปกหนังสือ) */
export async function storeImage(file: File, small = false) {
  const animated = await isAnimated(file)
  const full = small && !animated ? await shrink(file) : file
  let thumb: Blob | null = null
  try {
    // รูปเคลื่อนไหวไม่ทำรูปเล็ก แชทจะได้โชว์ตัวที่ขยับ
    if (!animated) thumb = await redraw(file, 900, 0.75)
  } catch {
    // ไฟล์ที่เบราว์เซอร์นี้อ่านไม่ออก เช่น HEIC เก็บต้นฉบับได้แต่ไม่มีตัวอย่าง
  }
  const files = useFiles()
  return {
    file: await files.put(full),
    thumb: thumb && thumb.size < full.size ? await files.put(thumb) : null,
    name: file.name || 'รูป',
    type: full.type || 'application/octet-stream',
    bytes: full.size,
    original: full === file,
    animated,
  }
}

/** รูปเคลื่อนไหวไม่เกิน 1 MB ใช้เป็นโปรไฟล์แบบขยับได้ (เลือกส่วนไม่ได้ ใช้กลางรูป) */
export const keepsMoving = async (file: File) => file.size <= 1_000_000 && (await isAnimated(file))

/** รูปโปรไฟล์จัตุรัส 256px ตามส่วนที่เลือก ไม่ได้เลือกใช้กลางรูป */
export async function storeAvatar(file: File, crop?: Crop) {
  let out: Blob = file
  if (!(await keepsMoving(file))) {
    const bmp = await createImageBitmap(file)
    const mid = Math.min(bmp.width, bmp.height)
    const c = crop ?? { x: (bmp.width - mid) / 2, y: (bmp.height - mid) / 2, side: mid }
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 256, 256)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, c.x, c.y, c.side, c.side, 0, 0, 256, 256)
    bmp.close()
    const made = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
    if (!made) throw new Error('อ่านรูปนี้ไม่ได้')
    out = made
  }
  return { file: await useFiles().put(out), thumb: null, name: 'รูปโปรไฟล์', type: out.type, bytes: out.size, original: false }
}
