import { describe, expect, it } from 'vitest'
import kelime from '../../src/data/kelime.json'
import packages from '../../src/data/packages.json'
import { alignReadings, reading } from '../../scripts/lib/compare.mjs'
import { describeDiff, readDiyanet } from '../../scripts/lib/diyanet.mjs'
import { docxText } from '../../scripts/lib/docx.mjs'
import { splitByWords } from '../../scripts/lib/words.mjs'
import { makeDocx } from './docx-fixture'

// Buradaki Arapça diziler uydurma hecelerdir; ayet değildir.
const codes = (tr, medina) =>
  alignReadings(reading(tr, 'tr'), reading(medina, 'medina')).map(([, , c]) => c)

describe('iki yazımın okunuş karşılaştırması', () => {
  it('uzatmanın farklı yazılması fark sayılmaz', () => {
    expect(codes('بَاتٖی', 'بَٰتِى')).toEqual([null, null])
    expect(codes('دَاوُ࣒دُ', 'دَاوُۥدُ')).toEqual([null, null, null])
  })
  it('değişen hareke, eksik şedde ve eksik uzatma yakalanır', () => {
    for (const bad of ['بِاتٖی', 'بَّاتٖی', 'بَتٖی', 'بَاتِ', 'بَادٖی']) {
      expect(codes(bad, 'بَٰتِى'), bad).toContain(undefined)
    }
  })
  it('birleşme şeddesi yalnızca cezimden ya da tenvinden sonra kabul edilir', () => {
    expect(codes('بَنْ لَدَ', 'بَن لَّدَ')).toEqual([null, null, 'IDGAM', null])
    expect(codes('بَنَ لَدَ', 'بَنَ لَّدَ')).toContain(undefined)
  })
})

describe('kelimelere bölme', () => {
  const split = (tr, words) => {
    const units = splitByWords(tr, words)
    expect(units.join('')).toBe(tr)
    return units
  }
  it('ayrı yazılan tek kelimeyi birleştirir, bitişik yazılan iki kelimeyi ayırır', () => {
    expect(split('یَا بَدَ سَدَ', ['يَٰبَدَ', 'سَدَ'])).toEqual(['یَا بَدَ ', 'سَدَ'])
    expect(split('ذُوبَدٍ سَدَ', ['ذُو', 'بَدٍ', 'سَدَ'])).toEqual(['ذُو', 'بَدٍ ', 'سَدَ'])
  })
})

describe('Word karşılaştırması', () => {
  // Hamdullah kodlu uydurma belge: U+06DC = ط durağı, U+06EA = çeker.
  const guide = new Map([
    ['1:1', 'بَدَ تَسٖی'],
    ['1:2', 'كَلَ مَنَؕ'],
    ['2:1', 'سَرَ حَفَ'],
  ])
  const doc = ['بَدَ تَسـ۪ي ﴿١﴾ كَلَ مَنَۜ ﴿٢﴾', 'سُورَةُ سَرَ', 'هَذَ هَذَ', 'سَرَ حَفَ ﴿١﴾']
  const read = (paragraphs) => readDiyanet(docxText(makeDocx(paragraphs)).text, guide)

  it('kod farkı, yaslama ve başlık dışında aynı metinde fark bulmaz', () => {
    const r = read(doc)
    expect(r.diffs).toEqual([])
    expect(r.verses).toEqual(guide)
    expect(r.numbers).toEqual({ ok: 3, wrong: 0 })
    expect(r.headings).toEqual([{ before: '2:1', text: 'سُورَةُ سَرَ هَذَ هَذَ' }])
  })
  it('tek harekesi değişen, eksik ve fazla kelimeli ayetleri gösterir', () => {
    const change = (i, from, to) => read(doc.map((p, k) => (k === i ? p.replace(from, to) : p)))
    const one = change(0, 'كَلَ', 'كِلَ')
    expect(one.diffs.map((d) => d.key)).toEqual(['1:2'])
    expect(describeDiff(one.diffs[0])).toContain('Word U+0650 | kopya U+064E')
    expect(one.verses.get('1:2')).toBe('كِلَ مَنَؕ')
    expect(change(0, 'كَلَ ', '').diffs.map((d) => d.key)).toEqual(['1:2'])
    expect(change(0, 'كَلَ', 'كَلَ زَزَ').diffs.map((d) => d.key)).toEqual(['1:2'])
    expect(change(0, 'مَنَۜ', 'مَنَۚ').diffs.map((d) => d.key)).toEqual(['1:2'])
  })
  it('Word olmayan dosyayı reddeder', () => {
    expect(() => docxText(Buffer.from('%PDF-1.7 değil'.repeat(5)))).toThrow('.docx')
  })
})

describe('kelime verisi', () => {
  it('77.429 kelimenin hepsinde gövde var ve sıklıklar tutuyor', () => {
    const count = kelime.stems.map(() => 0)
    let words = 0
    for (const list of Object.values(kelime.verses)) {
      for (const ids of list) {
        words++
        for (const id of new Set([ids].flat())) count[id]++
      }
    }
    expect(Object.keys(kelime.verses)).toHaveLength(6236)
    expect(words).toBe(77429)
    expect(count).toEqual(kelime.stems.map((s) => s[2]))
    expect(kelime.stems.every(([lemma, , , tag]) => lemma || tag)).toBe(true)
  })
})

describe('onaylı paket listesi', () => {
  it('ya boştur ya da tam doğrulanmış bir paketi gösterir', () => {
    if (packages.metin === null) return
    expect(packages.metin).toMatchObject({
      version: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
      sha256: expect.stringMatching(/^[\da-f]{64}$/),
      docxSha256: expect.stringMatching(/^[\da-f]{64}$/),
      verses: 6236,
      words: 77429,
    })
  })
})
