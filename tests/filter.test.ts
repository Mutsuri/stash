import { expect, it } from 'vitest'
import { reactive, computed } from 'vue'

// useStash ใช้ auto-import ของ Nuxt
Object.assign(globalThis, { reactive, computed })
const { matches } = await import('../app/composables/useStash')

const img = (type: string, animated?: boolean) => ({ file: 'f', thumb: null, name: 'n', type, bytes: 1, original: false, animated })
const msg = (images: ReturnType<typeof img>[]) => ({ t: 'msg' as const, id: 'x', room: 'inbox', kind: 'image' as const, text: '', images, at: 0, pinned: false, updatedAt: 0 })

it('แยกรูปนิ่งกับรูปเคลื่อนไหว รวมรูปที่ฝากก่อนหน้านี้', () => {
  const still = msg([img('image/jpeg', false)])
  const gif = msg([img('image/gif', true)])
  const oldGif = msg([img('image/gif')])
  const webp = msg([img('image/webp', true)])
  const mixed = msg([img('image/jpeg'), img('image/gif')])
  expect([still, gif, oldGif, webp, mixed].map((x) => matches(x, 'gif'))).toEqual([false, true, true, true, true])
  expect([still, gif, oldGif, webp, mixed].map((x) => matches(x, 'image'))).toEqual([true, false, false, false, true])
  expect(matches(still, 'all')).toBe(true)
  expect(matches({ ...still, kind: 'text', images: undefined }, 'image')).toBe(false)
})
