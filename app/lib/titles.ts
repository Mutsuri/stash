export interface Names {
  th: string
  jp: string
}

/** เรื่องที่เก็บก่อนแยกช่องชื่อ: "ชื่อญี่ปุ่น ชื่อไทย" ในช่องเดียว แยกตรงอักษรไทยตัวแรก */
export function splitName(name: string): Names {
  const at = name.search(/[\u0E00-\u0E7F]/)
  if (at < 0) return { th: '', jp: name.trim() }
  const before = name.slice(0, at).replace(/[\s\-–—|/:(\[]+$/, '').trim()
  return { th: name.slice(at).replace(/[)\]]+$/, '').trim(), jp: before }
}

export function namesOf(t: { name: string; th?: string; jp?: string }): Names {
  return t.th === undefined && t.jp === undefined ? splitName(t.name) : { th: t.th ?? '', jp: t.jp ?? '' }
}
/** ชื่อหลัก: ไทยก่อน */
export const headline = (n: Names) => n.th.trim() || n.jp.trim()
