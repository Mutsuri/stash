// ค้นชื่อเรื่องกับปกจาก AniList (ส่งไปแค่คำค้น)
export interface Found {
  anilistId: number
  /** ชื่อไทย ถ้า AniList มี */
  th: string
  /** ชื่อญี่ปุ่นแบบอ่านออกเสียง (โรมาจิ) */
  jp: string
  /** ชื่ออื่น ๆ ไว้ค้นหา */
  aliases: string[]
  cover: string
  info: string
}

interface Media {
  id: number
  format: string | null
  countryOfOrigin: string | null
  startDate: { year: number | null }
  title: { romaji: string | null; english: string | null; native: string | null }
  synonyms: string[]
  coverImage: { extraLarge: string | null; large: string | null }
}

const QUERY = `query($s:String,$t:MediaType){Page(perPage:24){media(search:$s,type:$t,isAdult:false,sort:SEARCH_MATCH){id format countryOfOrigin startDate{year} title{romaji english native} synonyms coverImage{extraLarge large}}}}`
const FORMATS: Record<string, string> = { MANGA: 'มังงะ', NOVEL: 'ไลต์โนเวล', ONE_SHOT: 'ตอนเดียวจบ', TV: 'ทีวี', TV_SHORT: 'ทีวีสั้น', MOVIE: 'หนัง', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'ตอนพิเศษ', MUSIC: 'เพลง' }
const COMICS: Record<string, string> = { KR: 'มันฮวา', CN: 'มันฮวาจีน', TW: 'มันฮวาไต้หวัน' }

export function toFound(m: Media): Found {
  const thai = m.synonyms.filter((s) => /[฀-๿]/.test(s))
  const aliases = [...new Set([...thai, m.title.english, m.title.romaji, m.title.native, ...m.synonyms].filter((s): s is string => Boolean(s)))]
  const kind = m.format === 'MANGA' && m.countryOfOrigin && COMICS[m.countryOfOrigin] ? COMICS[m.countryOfOrigin] : FORMATS[m.format ?? '']
  return {
    anilistId: m.id,
    th: thai[0] ?? '',
    jp: m.title.romaji ?? m.title.native ?? m.title.english ?? 'ไม่มีชื่อ',
    aliases: aliases.slice(0, 12),
    cover: m.coverImage.extraLarge ?? m.coverImage.large ?? '',
    info: [kind, m.startDate.year].filter(Boolean).join(' · '),
  }
}

export async function searchAniList(text: string, type: 'MANGA' | 'ANIME', signal: AbortSignal): Promise<Found[]> {
  let res: Response
  try {
    res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { s: text, t: type } }),
      signal,
    })
  } catch (err) {
    if (signal.aborted) throw err
    throw new Error(navigator.onLine ? 'ติดต่อ AniList ไม่ได้ เพิ่มเองไปก่อนได้' : 'ไม่มีอินเทอร์เน็ต เพิ่มเองไปก่อนได้')
  }
  if (res.status === 429) throw new Error('ค้นถี่เกินไป รอสักครู่แล้วลองใหม่')
  if (!res.ok) throw new Error('AniList มีปัญหา เพิ่มเองไปก่อนได้')
  const data = (await res.json()) as { data?: { Page?: { media?: Media[] } } }
  return (data.data?.Page?.media ?? []).map(toFound)
}
