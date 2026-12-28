import { describe, expect, it } from 'vitest'
import kelime from '../../src/data/kelime.json'
import packages from '../../src/data/packages.json'
import { alignReadings, reading } from '../../scripts/lib/compare.mjs'
import { readDiyanet } from '../../scripts/lib/diyanet.mjs'
import { bodyText, docxText } from '../../scripts/lib/docx.mjs'
import { crossCheck, selfCheck } from '../../scripts/lib/verify.mjs'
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

describe('denetimin kendisi', () => {
  const problems = (tr, medina) => {
    const verses = new Map([['5:9', tr]])
    const tanzil = new Map([['5:9', medina]])
    return [...crossCheck(verses, tanzil).unexplained, ...selfCheck(verses, tanzil)]
  }
  it('ayet başındaki kelimenin kendi şeddesi silinirse yakalar', () => {
    expect(problems('اَلَّدٖی بَدَ', 'ٱلَّدِى بَدَ')).toEqual([])
    expect(problems('اَلَدٖی بَدَ', 'ٱلَّدِى بَدَ')).not.toEqual([])
  })
  it('kesik harflerde küçük elifi, ardındaki kelimede cezmi arar', () => {
    expect(problems('حٰمٓ بَدْ', 'حمٓ بَدْ')).toEqual([])
    expect(problems('حمٓ بَدْ', 'حمٓ بَدْ')).not.toEqual([])
    expect(problems('حٰمٓ بَد', 'حمٓ بَدْ')).not.toEqual([])
  })
})

describe('Word karşılaştırması', () => {
  // Hamdullah kodlu uydurma belge: U+06DC = ط durağı ya da sekte, U+06D8 = ز
  // durağı, U+06E2 = م durağı, U+06EA = çeker. 1:1 besmelenin yerini tutar.
  const guide = new Map([
    ['1:1', 'بَدَ تَسٖی'],
    ['1:2', 'كَلَ مَنَؕ'],
    ['2:1', 'سَرَ حَفَ'],
    ['2:2', 'عَجًۜاؕ قَدَ'],
    ['2:3', 'فَنَۘ وَا\u200cكِ'],
  ])
  const names = { 1: 'فَتَ', 2: 'سَرَ' }
  const doc = [
    'سُورَةُ فَتَ',
    'بَدَ تَسـ۪ي ﴿١﴾ كَلَ مَنَۜ ﴿٢﴾',
    'سُورَةُ سَرَ',
    'بَدَ تَسـ۪ي',
    'سَرَ حَفَ ﴿١﴾ عَجًۜاۜ قَدَ ﴿٢﴾ فَنَۢ وَاكِ ﴿٣﴾',
  ].join('\n')
  const read = (text) => readDiyanet(docxText(makeDocx(text.split('\n'))), guide, names)
  const change = (from, to) => {
    const text = doc.replace(from, to)
    expect(text).not.toBe(doc)
    return read(text)
  }
  const keys = (from, to) => change(from, to).issues.map((i) => i.key)

  it('kod farkı, yaslama ve sure başlığı dışında aynı metinde bir şey bulmaz', () => {
    const r = read(doc)
    expect(r.issues).toEqual([])
    expect(r.verses).toEqual(guide)
  })
  it('değişen, eksik ve fazla karakteri kendi ayetinde gösterir', () => {
    const one = change('كَلَ', 'كِلَ')
    expect(one.issues).toHaveLength(1)
    expect(one.issues[0]).toMatchObject({ key: '1:2', text: expect.stringContaining('Word U+0650 | kopya U+064E') })
    expect(one.verses.get('1:2')).toBe('كِلَ مَنَؕ')
    expect(keys('كَلَ ', '')).toEqual(['1:2'])
    expect(keys('كَلَ', 'كَلَ زَزَ')).toEqual(['1:2'])
    expect(keys('مَنَۜ', 'مَنَۚ')).toEqual(['1:2'])
  })
  it('sure ve ayet sınırındaki fazla kelimeyi başlık sanmaz', () => {
    expect(keys('سَرَ حَفَ', 'زَزَ سَرَ حَفَ')).toEqual(['2:1'])
    expect(keys('مَنَۜ ﴿٢﴾', 'مَنَۜ زَزَ ﴿٢﴾')).toEqual(['1:2'])
    expect(keys('حَفَ ﴿١﴾', 'حَفَ زَزَ ﴿١﴾')).toEqual(['2:1'])
    expect(keys('وَاكِ ﴿٣﴾', 'وَاكِ ﴿٣﴾ زَزَ')).toEqual(['başlık son'])
    expect(keys('سُورَةُ سَرَ', 'سُورَةُ زَزَ')).toEqual(['başlıklar'])
    expect(keys('سُورَةُ فَتَ', 'سُورَةُ فَتَ زَزَ')).toEqual(['başlık 1:1'])
  })
  it('ayet numaralarını ve okunamayan simgeleri denetler', () => {
    expect(keys('حَفَ ﴿١﴾', 'حَفَ ﴿٧﴾')).toEqual(['numara 2:1'])
    expect(keys('حَفَ ﴿١﴾', 'حَفَ')).toEqual(['numara 2:1'])
    expect(keys('سَرَ حَفَ ﴿١﴾', 'سَرَ ﴿٤﴾ حَفَ ﴿١﴾')).toEqual(['numara 2:1'])
    expect(keys(/ ﴿.﴾/g, '')).toEqual(['numaralar'])
    expect(keys('حَفَ ﴿١﴾', 'حَفَ ﴿١﴾ ﴿٩﴾')).toEqual(['numara 2:1'])
    expect(keys('سُورَةُ سَرَ\nبَدَ تَسـ۪ي', 'سُورَةُ سَرَ\nبَدَ تَسـ۪ي ﴿٧﴾')).toEqual(['başlık 2:1'])
    expect(keys('مَنَۜ ﴿٢﴾', 'مَنَۜ ﴿٢﴾ ۚ')).toEqual(['başlık 2:1'])
    expect(keys('قَدَ', 'قَدَ\ue010')).toEqual(['simgeler'])
  })
  it('kabul edilen farkta metni rehberden değil Word’den alır', () => {
    expect(change('فَنَۢ', 'فَنَۘ').verses.get('2:3')).toBe('فَنَؗ وَا\u200cكِ')
    expect(change('عَجًۜاۜ', 'زَزَ عَجًۜاۜ').verses.get('2:2')).toBe('زَزَ عَجًۜاؕ قَدَ')
    expect(change('فَنَۢ', 'فِنَۢ\u200f').verses.get('2:3')).toBe('فِنَۘ وَا\u200cكِ')
  })
  it('standart kodlu belgeyi çevirmeden karşılaştırır, sekteyi duraktan ayırır', () => {
    const standard = [...guide].map(([k, v]) => `${k === '1:1' ? 'سُورَةُ فَتَ ' : k === '2:1' ? 'سُورَةُ سَرَ بَدَ تَسٖی ' : ''}${v} ﴿${k.split(':')[1]}﴾`).join(' ')
    expect(read(standard).issues).toEqual([])
    const vowel = read(standard.replace('عَجًۜاؕ', 'عِجًۜاؕ'))
    expect(vowel.issues.map((i) => i.key)).toEqual(['2:2'])
    expect(vowel.verses.get('2:2')).toBe('عِجًۜاؕ قَدَ')
    expect(read(standard.replace('ًۜ', 'ًؕ')).issues.map((i) => i.key)).toEqual(['2:2'])
  })
  it('yâ harfi belirsiz işaret sayılmaz', () => {
    const { issues, verses } = readDiyanet({ text: 'سُورَةُ سَرَ كِيْيِ ﴿١﴾' }, new Map([['1:1', 'كَیْيِ']]), { 1: 'سَرَ' })
    expect(issues.map((i) => i.key)).toEqual(['1:1'])
    expect(verses.get('1:1')).toBe('كِیْيِ')
  })
  it('sekte mi durak mı bilinemeyen farkı gerekçeyle bile geçirmez', () => {
    for (const to of ['عَجًاۜ', 'عِجًۜاۜ', 'عَجًۜاۜقَدَ']) {
      const { issues } = change(to.length > 9 ? 'عَجًۜاۜ قَدَ' : 'عَجًۜاۜ', to)
      expect(issues.filter((i) => i.blocking).map((i) => i.key), to).toEqual(['belirsiz 2:2'])
    }
    expect(change('فَنَۢ وَاكِ', 'فِنَۢ وَا\u200cكِ').verses.get('2:3')).toBe('فِنَۘ وَا\u200cكِ')
  })
  it('silinmiş metni ve yinelenen kopyayı almaz, canlı metni korur', () => {
    const t = (x) => `<w:r><w:t>${x}</w:t></w:r>`
    const xml = `<w:p><w:rPr><w:del w:id="1"/></w:rPr>${t('A')}</w:p><w:p>${t('B')}<w:del w:id="2">${t('X')}</w:del>` +
      `<mc:Fallback>${t('Y')}</mc:Fallback>${t('C &amp; D')}<w:sym w:char="F0"/></w:p>`
    expect(bodyText(xml)).toEqual({ text: 'A\nBC & D \n', symbols: 1 })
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
