import { describe, expect, it } from 'vitest'
import { toFound } from '../app/lib/anilist'
import { headline, namesOf, splitName } from '../app/lib/titles'

const base = { id: 1, format: 'MANGA', countryOfOrigin: 'JP', startDate: { year: 2020 }, title: { romaji: 'Romaji', english: 'English', native: '日本' }, synonyms: [] as string[], coverImage: { extraLarge: 'https://x/1.jpg', large: null } }

describe('AniList', () => {
  it('แยกชื่อไทยกับญี่ปุ่น', () => {
    expect(toFound({ ...base, synonyms: ['Alt', 'ชื่อไทย'] })).toMatchObject({ th: 'ชื่อไทย', jp: 'Romaji' })
    expect(toFound(base)).toMatchObject({ th: '', jp: 'Romaji' })
    expect(toFound({ ...base, title: { romaji: null, english: 'E', native: '日本' } }).jp).toBe('日本')
  })
  it('บอกชนิดและเก็บชื่ออื่นไว้ค้น', () => {
    expect(toFound({ ...base, countryOfOrigin: 'KR' }).info).toBe('มันฮวา · 2020')
    expect(toFound({ ...base, format: 'NOVEL', startDate: { year: null } }).info).toBe('ไลต์โนเวล')
    expect(toFound(base).aliases).toEqual(['English', 'Romaji', '日本'])
  })
})

describe('ชื่อเรื่อง', () => {
  it('แยกชื่อที่พิมพ์รวมช่องเดียว', () => {
    expect(splitName('Doumo, Suki desu คนปรุงยาขวดนี้')).toEqual({ th: 'คนปรุงยาขวดนี้', jp: 'Doumo, Suki desu' })
    expect(splitName('Title (ชื่อไทย)')).toEqual({ th: 'ชื่อไทย', jp: 'Title' })
    expect(splitName('One Title')).toEqual({ th: '', jp: 'One Title' })
    expect(splitName('ชื่อไทย ภาค 2')).toEqual({ th: 'ชื่อไทย ภาค 2', jp: '' })
  })
  it('ชื่อที่แยกช่องแล้วใช้ตามนั้น', () => {
    expect(namesOf({ name: 'x ย', th: 'ก', jp: '' })).toEqual({ th: 'ก', jp: '' })
    expect(headline({ th: ' ', jp: 'J' })).toBe('J')
  })
})
