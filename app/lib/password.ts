// สุ่มรหัสผ่าน ไม่ใช้ตัวที่อ่านสับสน (0 O o 1 l I)
const LOWER = 'abcdefghijkmnpqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGIT = '23456789'
const SYMBOL = '!@#$%^&*-_=+?'

/** เลขสุ่ม 0..n-1 แบบไม่เอนเอียง */
function below(n: number): number {
  const limit = 256 - (256 % n)
  const b = new Uint8Array(1)
  do crypto.getRandomValues(b)
  while (b[0]! >= limit)
  return b[0]! % n
}
const pick = (s: string) => s[below(s.length)]!

export function generatePassword(length: number, symbols: boolean): string {
  const sets = symbols ? [LOWER, UPPER, DIGIT, SYMBOL] : [LOWER, UPPER, DIGIT]
  const all = sets.join('')
  // มีครบทุกชนิดอย่างน้อยอย่างละตัว แล้วสลับตำแหน่ง
  const out = sets.map(pick)
  while (out.length < length) out.push(pick(all))
  for (let i = out.length - 1; i > 0; i--) {
    const j = below(i + 1)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out.join('')
}
