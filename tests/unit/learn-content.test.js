import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { openContent, shapeAt, validateContent, wordText } from '../../src/lib/learn/content'
import { itemSeconds } from '../../src/lib/learn/lesson'
import { SETTINGS } from '../../src/lib/learn/settings'
import { bigContent, packFor, packOf, sample } from './learn-fixture'

const change = (id, patch) => ({
  ...sample,
  items: sample.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
})

describe('yayımlanan içerik', () => {
  it('biçime uyar, "deneme" etiketlidir ve yalnızca ekranı olan türleri taşır', () => {
    expect(validateContent(sample)).toEqual([])
    expect(sample.trial).toBe(true)
    expect([...new Set(sample.items.map((it) => it.type))]).toEqual(['harf', 'hece', 'kelime'])
  })

  it('yalnızca 1. harf grubudur; harf ve hareke kodları kimlikle aynıdır', () => {
    expect(sample.items.filter((it) => it.type === 'harf').map((it) => it.text)).toEqual([...'المن'])
    for (const it of sample.items.filter((x) => x.text)) {
      const codes = [...it.text].map((c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'))
      expect(it.id).toBe(`${it.type}-${codes.join('-')}`)
    }
  })

  it('kelime adresleri gerçektir, birden çok kez yer almaz ve ayeti dinleme süresine sığar', () => {
    const refs = sample.items.filter((it) => it.ref).map((it) => it.ref)
    expect(new Set(refs).size).toBe(refs.length)
    for (const ref of refs) {
      const [s, v, w] = ref.split(':').map(Number)
      const { verses } = JSON.parse(readFileSync(new URL(`../../public/data/surah-${s}.json`, import.meta.url)))
      const verse = verses.find((x) => x.verse_number === v)
      // Depodaki yazım yalnızca adresi sınar: kelime öğretilen işaretlerden mi oluşuyor?
      const taught = sample.items.find((it) => it.ref === ref).needs
        .flatMap((id) => [...sample.items.find((it) => it.id === id).text])
      expect([...verse.arabic_words[w - 1]].filter((c) => !taught.includes(c))).toEqual([])
      for (const t of Object.values(verse.timings)) {
        expect(t.at(-1)).toBeLessThanOrEqual(SETTINGS.seconds.dinle * 1000)
      }
    }
  })

  it('her öge kendi bölümüne sığar; yoksa derse hiç giremezdi', () => {
    for (const { items } of [sample, bigContent().data]) {
      for (const it of items) {
        const room = Math.min(...Object.values(SETTINGS.shares).map((s) => s.yeni))
        expect(itemSeconds(it, undefined)).toBeLessThanOrEqual(room)
      }
    }
  })
})

describe('biçim denetimi', () => {
  it.each([
    ['kaynak yok', 'harf-0627', { source: [] }, 'kaynağı göstermeli'],
    ['tanımsız kaynak', 'harf-0627', { source: ['yok'] }, 'kaynağı göstermeli'],
    ['bilinmeyen ön koşul', 'harf-0627', { needs: ['harf-9999'] }, 'harf-9999 yok'],
    ['kelime metni yazılmış', 'kelime-114-6-1', { text: 'لَ' }, 'text alanı bu türde yok'],
    ['hece yerine kelime', 'hece-0644-064E', { text: 'لَنَ' }, 'bir harf ve harekesi'],
    ['bozuk adres', 'kelime-114-6-1', { ref: '114:6' }, 'sure:ayet:kelime'],
    ['bilinmeyen basamak', 'harf-0627', { stage: 5 }, 'stage'],
    ['anlam tek kaynakla', 'kelime-114-6-1', { type: 'anlam', meaning: 'x', source: ['adres'] }, 'iki kaynak'],
    ['anlamda Arapça metin', 'kelime-114-6-1', { type: 'anlam', meaning: 'لَ' }, 'Arapça metin içeremez'],
    ['kuralda az örnek', 'kelime-114-6-1', { type: 'kural', ref: undefined, title: 'x', body: 'x', examples: ['1:1:1'] }, 'en az 10'],
  ])('%s', (_, id, patch, message) => {
    expect(validateContent(change(id, patch)).join('\n')).toContain(message)
  })

  it('ön koşul döngüsünü ve bölünmüş parçayı yakalar', () => {
    expect(validateContent(change('harf-0644', { needs: ['hece-0644-064E'] })).join()).toContain(
      'döngüsü: harf-0644 → hece-0644-064E → harf-0644',
    )
    expect(validateContent(change('harf-0644', { part: 'araya-giren' })).join()).toContain('bölünmüş')
    expect(validateContent(bigContent().data)).toEqual([])
  })
})

describe('metin kapısı', () => {
  const words = sample.items.filter((it) => it.type === 'kelime').map((it) => it.id)

  it('paket yokken kelimeler kapalı, harf ve heceler açıktır', () => {
    const open = openContent(sample)
    expect(sample.items.filter((it) => open.usable(it.id)).map((it) => it.type)).not.toContain('kelime')
    expect(open.usable('harf-0627')).toBe(true)
    expect(open.hasText).toBe(false)
  })

  it('öğretilmemiş tek işaret taşıyan kelime gizlenir', () => {
    const pack = packFor(sample)
    expect(openContent(sample, pack).rejected).toEqual([])
    pack.verses['114:6'][0] = pack.verses['114:6'][0].trim() + '\u0651 ' // şedde
    const open = openContent(sample, pack)
    expect(open.rejected).toEqual(['kelime-114-6-1'])
    expect(words.filter(open.usable)).toHaveLength(words.length - 1)
  })

  it('ön koşulu gizlenen öge de gizlenir; basamağı kilitlemez', () => {
    const big = bigContent()
    const rule = big.data.items.find((it) => it.id === 'r0')
    const [s, v] = rule.examples[3].split(':')
    big.pack.verses[`${s}:${v}`][0] = 'بْ '
    expect(openContent(big.data, big.pack).rejected).toEqual(['r0', 'r1', 'r2', 'r3', 'r4', 'r5'])
  })

  it('bitişik yazılan ya da bölünen kelime tek başına gösterilmez', () => {
    const pack = { verses: { '1:1': ['مَ', 'لَ ', 'نَ مَ ', 'لَ'] } }
    expect([1, 2, 3, 4, 5].map((w) => wordText(pack, `1:1:${w}`))).toEqual([null, null, null, 'لَ', null])
    expect(wordText(packOf({ '2:3:4': 'مِ' }), '2:3:4')).toBe('مِ')
  })

  it('harfin konumu yalnızca görünmez birleştiriciyle kurulur', () => {
    expect(['basta', 'ortada', 'sonda'].map((p) => shapeAt('ل', p).replaceAll('\u200d', '-'))).toEqual(['ل-', '-ل-', '-ل'])
  })
})
