import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import index from '../../src/data/index.json'
import kelime from '../../src/data/kelime.json'
import { withTurkishText } from '../../src/lib/arabicText'
import { getReciter, getTimedWords, resumeTime, verseSpan } from '../../src/lib/recitation'
import { wordAudio, wordStems } from '../../src/lib/words'

const surah = (id) =>
  JSON.parse(readFileSync(new URL(`../../public/data/surah-${id}.json`, import.meta.url), 'utf8')).verses
const reciters = index.reciters.map((r) => r.id)

describe('kelime dizini', () => {
  it('metin, 12 kârinin zamanları ve kelime verisi aynı sırayı paylaşır; her kelimenin sesi vardır', () => {
    expect(reciters).toHaveLength(12)
    const mismatched = []
    const silent = []
    let words = 0
    for (const { id, audio_surah: s, range } of index.entries) {
      if (range) continue
      for (const v of surah(id)) {
        const n = v.arabic_words.length
        const key = v.verse_number ? `${s}:${v.verse_number}` : '1:1'
        if (kelime.verses[key].length !== n) mismatched.push(key)
        for (const r of reciters) {
          if (v.timings[r]?.length !== 2 * n) mismatched.push(`${key} kâri ${r}`)
        }
        if (!v.verse_number) continue
        words += n
        for (let i = 0; i < n; i++) {
          if (!reciters.some((r) => v.timings[r][2 * i] >= 0 && v.timings[r][2 * i + 1] > v.timings[r][2 * i])) {
            silent.push(`${key}:${i + 1}`)
          }
        }
      }
    }
    expect(words).toBe(77429)
    expect(mismatched).toEqual([])
    expect(silent).toEqual([])
  })

  it('kelimenin gövdesini ve kârinin kaydındaki yerini verir', () => {
    const [verse] = surah(1)
    expect(wordStems(kelime, 1, 1, 1)).toEqual([
      { lemma: kelime.stems[1][0], root: kelime.stems[1][1], count: kelime.stems[1][2], tag: null },
    ])
    expect(wordStems(kelime, 1, 1, 9)).toEqual([])
    const reciter = getReciter(7)
    const [start, end] = verse.timings[7].slice(2, 4)
    expect(wordAudio(reciter, 1, verse, 1)).toEqual({
      url: `${reciter.audio_base}001001.mp3`, start, end,
    })
    const untimed = { ...verse, timings: { 7: [-1, -1] } }
    expect(wordAudio(reciter, 1, untimed, 0)).toBeNull()
  })
})

describe('kesintisiz tilavette kalınan yer', () => {
  it('aynı kâride saniyeden, başka kâride aynı ayetin başından sürer', () => {
    const verses = surah(67)
    const saved = { contTime: 240, contReciter: 10, contVerse: 20 }
    expect(resumeTime(saved, verses, 10)).toBe(240)
    const verse = verses.find((v) => v.verse_number === 20)
    const other = resumeTime(saved, verses, 8)
    expect(other).toBe(verseSpan(verse, 8)[0] / 1000)
    expect(other).toBeGreaterThan(300)
    expect(resumeTime({ verseNumber: 5 }, verses, 8)).toBe(0)
    expect(resumeTime(null, verses, 8)).toBe(0)
  })
})

describe('Türkiye yazımına geçiş', () => {
  const verses = [
    { verse_number: 0, arabic_words: ['a'], timings: { 7: [0, 5] } },
    { verse_number: 1, arabic_words: ['b', 'c'], timings: { 7: [0, 5, 5, 9] } },
  ]
  it('metni değiştirir, zamanları korur, aralara boşluk eklemez', () => {
    const out = withTurkishText(verses, 5, { verses: { '1:1': ['A'], '5:1': ['B x ', 'C'] } })
    expect(getTimedWords(out[1], 7)).toEqual([
      { text: 'B x ', start: 0, end: 5 }, { text: 'C', start: 5, end: 9 },
    ])
    expect(out[0].arabic_words).toEqual(['A'])
  })
  it('bir ayet bile uymazsa bütün bölüm eski yazımda kalır', () => {
    expect(withTurkishText(verses, 5, { verses: { '1:1': ['A'], '5:1': ['B'] } })).toBe(verses)
    expect(withTurkishText(verses, 5, { verses: { '5:1': ['B', 'C'] } })).toBe(verses)
  })
})
