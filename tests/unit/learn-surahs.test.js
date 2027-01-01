import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import approved from '../../src/data/packages.json'
import checked from '../../src/data/kelime-ses.json'
import data from '../../src/data/ilk-sureler.json'
import voices from '../../src/data/sure-ses.json'
import { updatePrefs } from '../../src/lib/prefs'
import { SURAHS, openVerse, stopNote, verseCount, verseItem, verseOfId, verseVoice } from '../../src/lib/learn/surahs'
import { curriculum } from './learn-fixture'

const verseData = (s) => JSON.parse(readFileSync(new URL(`../../public/data/surah-${s}.json`, import.meta.url))).verses
beforeEach(() => {
  vi.stubGlobal('fetch', async (url) => ({ ok: true, status: 200, json: async () => ({ verses: verseData(/surah-(\d+)/.exec(url)[1]) }) }))
})

const keys = Object.keys(data.verses)
/** Harf sayıları doğru, anlamsız kelimelerden paket. */
const pack = { verses: Object.fromEntries(keys.map((k) => [k, data.verses[k].letters.map((n) => `${'\u0628\u064e'.repeat(n)} `)])) }

/** docs/ILK-11-SURE-TECVID.md'deki yerler: ["tür adres"] */
const listed = readFileSync(new URL('../../docs/ILK-11-SURE-TECVID.md', import.meta.url), 'utf8')
  .split('\n')
  .map((line) => line.split('|').map((c) => c.trim()))
  .filter((c) => c.length === 7 && /^\d+$/.test(c[4]))
  .flatMap(([, kind, , , count, refs]) => {
    const list = refs === '—' ? [] : refs.split(', ')
    expect([kind, list.length]).toEqual([kind, Number(count)])
    return list.map((ref) => `${kind} ${ref}`)
  })

describe('ilk 11 sure', () => {
  it('sureler, ayet ve kelime sayıları uygulamanın verisiyle aynıdır', () => {
    expect(SURAHS).toEqual([1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114])
    for (const s of SURAHS) {
      const verses = verseData(s).filter((v) => v.verse_number > 0)
      expect(verseCount(s)).toBe(verses.length)
      for (const v of verses) expect(data.verses[`${s}:${v.verse_number}`].letters).toHaveLength(v.arabic_words.length)
    }
  })

  it('her kelime en az bir derse bağlıdır', () => {
    const ids = new Set(curriculum.lessons.map((l) => l.id))
    let words = 0
    for (const { lessons, letters } of Object.values(data.verses)) {
      expect(lessons).toHaveLength(letters.length)
      for (const list of lessons) {
        words++
        expect(list.length).toBeGreaterThan(0)
        for (const id of list) expect(ids.has(id)).toBe(true)
      }
    }
    expect(words).toBe(230)
  })

  it('işaretler tecvid listesiyle birebir aynıdır: eksik ya da fazla yer yoktur', () => {
    const shown = keys.flatMap((key) => data.verses[key].places.map(([kind, w1, , w2]) => `${data.kinds[kind]} ${key}:${w1 === w2 ? w1 : `${w1}-${w2}`}`))
    expect(shown).toHaveLength(150)
    expect(shown.sort()).toEqual(listed.sort())
  })

  it('her yer kelimelerinde boyanır, yersiz kelime boyanmaz, her yerin denetlenmiş sesi vardır', () => {
    for (const key of keys) {
      const { words, places, marked } = openVerse(pack, key)
      expect(marked).toBe(true)
      expect(places).toHaveLength(data.verses[key].places.length)
      for (const [n, p] of places.entries()) {
        expect(checked.doubtful[p.clip]).toBeDefined()
        for (let w = p.from; w <= p.to; w++) {
          expect(words[w - 1].places).toContain(n)
          // Yerin ilk ve son harfi boyanan bölümün içindedir.
          const inside = (letter) => words[w - 1].parts.some((x) => x.start <= letter * 2 && letter * 2 + 2 <= x.end)
          if (w === p.from) expect(inside(p.first)).toBe(true)
          if (w === p.to) expect(inside(p.last)).toBe(true)
        }
      }
      for (const w of words) expect(w.parts.length > 0).toBe(w.places.length > 0)
    }
  })

  it('harf sayısı tutmayan ayette hiçbir yer işaretlenmez; eksik ayet açılmaz', () => {
    const other = { verses: { ...pack.verses, '112:1': ['\u0628\u064e ', ...pack.verses['112:1'].slice(1)] } }
    const verse = openVerse(other, '112:1')
    expect(verse.marked).toBe(false)
    expect(verse.places).toEqual([])
    expect(verse.words.every((w) => !w.parts.length && !w.places.length && w.lessons.length)).toBe(true)
    expect(openVerse({ verses: {} }, '112:1')).toBeNull()
    expect(openVerse(null, '112:1')).toBeNull()
  })

  it('onaylı metin paketi varsa işaretler o paketten üretilmiştir', () => {
    // Düşerse: list-tecvid.mjs, build-sureler.mjs ve check-word-audio.mjs --yaz yeniden çalıştırılmalı.
    if (approved.metin) expect(data.pack.sha256).toBe(approved.metin.sha256)
    else expect(data.pack.version).toMatch(/-deneme$/)
  })

  it('zamanı sesle uyuşmayan ya da hiç olmayan kelime takip edilmez', async () => {
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      updatePrefs({ reciterId: id })
      for (const key of keys) {
        const voice = await verseVoice(key)
        const off = voices.off[key]?.[id] ?? []
        expect(voice.words.flatMap((w, i) => (w ? [] : [i + 1]))).toEqual(off)
        expect(voice.closed).toBe(off.length)
        const timed = voice.words.filter(Boolean)
        for (const [i, w] of timed.entries()) if (i) expect(w.start).toBeGreaterThanOrEqual(timed[i - 1].end)
      }
    }
  })

  it('durunca okunuş yalnızca kuralın söylediği yerde yazılır; ayet kimliği geri çözülür', () => {
    expect(stopNote('\u0628\u064e\u0628\u064f')).toBe('son harf cezimli okunur')
    expect(stopNote('\u0628\u064e\u0628\u0652')).toBeNull()
    expect(verseOfId(verseItem('112:1').id)).toBe('112:1')
    expect(verseOfId('kelime-112-1-1')).toBeNull()
  })
})
