import { describe, expect, it } from 'vitest'
import { isAnimated } from '../app/composables/useImages'

const blob = (text: string, type: string) => new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))], { type })

describe('รูปเคลื่อนไหว', () => {
  it('แยก GIF, WebP และ PNG ที่ขยับออกจากรูปนิ่ง', async () => {
    expect(await isAnimated(blob('GIF89a', 'image/gif'))).toBe(true)
    expect(await isAnimated(blob('RIFF....WEBPVP8X..........ANIM', 'image/webp'))).toBe(true)
    expect(await isAnimated(blob('RIFF....WEBPVP8 ....ANIM', 'image/webp'))).toBe(false)
    expect(await isAnimated(blob('\x89PNG....IHDR....acTL....IDAT', 'image/png'))).toBe(true)
    expect(await isAnimated(blob('\x89PNG....IHDR....IDAT..acTL', 'image/png'))).toBe(false)
    expect(await isAnimated(blob('xxxx', 'image/jpeg'))).toBe(false)
  })
})
