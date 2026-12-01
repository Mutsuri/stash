export interface Conn {
  url: string
  secret: string
}
export interface Row {
  id: string
  rev: number
  deleted: boolean
  data: string
}

export class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export async function call<T>(conn: Conn, op: string, body: object = {}, timeout = 60_000): Promise<T> {
  let res: Response
  try {
    // text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight ซึ่ง Apps Script ไม่รองรับ
    // ไม่ส่งคุกกี้ กันปัญหาเข้าหลายบัญชี Google
    res = await fetch(conn.url, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, secret: conn.secret, op }),
      signal: AbortSignal.timeout(timeout),
    })
  } catch {
    throw new ApiError('network', navigator.onLine ? 'ติดต่อหลังบ้านไม่ได้' : 'ไม่มีอินเทอร์เน็ต')
  }
  let data: { ok: boolean; code?: string; error?: string }
  try {
    data = await res.json()
  } catch {
    throw new ApiError('reply', 'หลังบ้านตอบกลับผิดรูปแบบ ตรวจการ Deploy ว่าให้สิทธิ์ "ทุกคน"')
  }
  if (!data.ok) throw new ApiError(data.code ?? 'server', data.error ?? 'หลังบ้านมีปัญหา')
  return data as T
}
