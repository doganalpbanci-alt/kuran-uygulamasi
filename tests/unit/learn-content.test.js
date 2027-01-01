import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { openContent, promptShape, shapeAt, validateContent, wordText } from '../../src/lib/learn/content'
import { currentLesson, introOf, lessonOf } from '../../src/lib/learn/curriculum'
import { itemSeconds } from '../../src/lib/learn/lesson'
import { SETTINGS } from '../../src/lib/learn/settings'
import { bigContent, curriculum, packFor, packOf, sample } from './learn-fixture'

const change = (id, patch) => ({
  ...sample,
  items: sample.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
})

describe('yayımlanan içerik', () => {
  const items = curriculum.items
  const byId = new Map(items.map((it) => [it.id, it]))

  it('biçime uyar, "deneme" etiketlidir ve ilk üç basamağı, ekranı olan türlerle taşır', () => {
    expect(validateContent(curriculum)).toEqual([])
    expect(curriculum.trial).toBe(true)
    expect([...new Set(items.map((it) => it.type))].sort()).toEqual(['harf', 'hece', 'kelime', 'kural'])
    expect([...new Set(items.map((it) => it.stage))]).toEqual([1, 2, 3])
    expect(curriculum.lessons).toHaveLength(35)
    expect(items.filter((it) => it.type === 'harf')).toHaveLength(28)
    expect(items.filter((it) => it.type === 'hece')).toHaveLength(84)
    expect(items.filter((it) => it.type === 'kelime' && it.stage === 1)).toHaveLength(56)
    expect(items.filter((it) => it.type === 'kural')).toHaveLength(28)
  })

  it('harf ve hareke kodları kimlikle aynıdır', () => {
    for (const it of items.filter((x) => x.text)) {
      const codes = [...it.text].map((c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'))
      expect(it.id).toBe(`${it.type}-${codes.join('-')}`)
    }
  })

  it('ilk yayımın hiçbir kimliği kaybolmaz ya da anlam değiştirmez', () => {
    expect(sample.items).toHaveLength(18)
    for (const { id, type, text, ref } of sample.items) expect(byId.get(id)).toMatchObject({ id, type, ...(text ? { text } : { ref }) })
  })

  it('her harf ve hecenin kaynaklı açıklaması vardır', () => {
    for (const it of items.filter((x) => x.text)) {
      const info = introOf(curriculum, it)
      expect(info.source).toMatch(/, s\. \d/)
      if (it.type === 'harf') expect(info.mahrec).toBe(curriculum.letters.find((l) => l.id === it.id).mahrec)
      else {
        expect(curriculum.lessons[0].body).toContain(`${info.name}: ${info.body}`)
        expect({ Üstün: '\u064e', Esre: '\u0650', Ötre: '\u064f' }[info.name]).toBe(it.text[1])
      }
      for (const t of info.ozellik) expect(['kalın', 'peltek', 'boğaz']).toContain(t)
    }
    expect(introOf(curriculum, byId.get('hece-0631-0650')).extra).toBe('Ra üstün ve ötreyle kalın, esreyle ince okunur.')
    expect(introOf(curriculum, byId.get('hece-0628-0650')).extra).toBeNull()
  })

  it('sıradaki konu, hazır olmayan ögesi bulunan ilk derstir', () => {
    const open = openContent(curriculum)
    expect(currentLesson(open, curriculum, () => false).id).toBe('ders-harf-1')
    expect(currentLesson(open, curriculum, (id) => lessonOf(curriculum, byId.get(id)).id === 'ders-harf-1').id).toBe('ders-harf-2')
    expect(currentLesson(open, curriculum, () => true)).toBeNull()
  })

  it('kelime adresleri gerçektir, birden çok kez yer almaz ve ayeti dinleme süresine sığar', () => {
    const refs = items.filter((it) => it.ref).map((it) => it.ref)
    expect(new Set(refs).size).toBe(refs.length)
    for (const ref of refs) {
      const [s, v, w] = ref.split(':').map(Number)
      const { verses } = JSON.parse(readFileSync(new URL(`../../public/data/surah-${s}.json`, import.meta.url)))
      const verse = verses.find((x) => x.verse_number === v)
      expect(verse.arabic_words[w - 1]).toBeTruthy()
      for (const t of Object.values(verse.timings)) {
        expect(t.at(-1)).toBeLessThanOrEqual(SETTINGS.seconds.dinle * 1000)
      }
    }
  })

  it('her öge kendi bölümüne sığar; yoksa derse hiç giremezdi', () => {
    for (const list of [items, sample.items, bigContent().data.items]) {
      for (const it of list) {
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

  it('sorulan biçim doğru seçenekle aynı yazılmaz', () => {
    for (const it of curriculum.items.filter((x) => x.text)) {
      for (const p of it.type === 'harf' ? ['basta', 'ortada', 'sonda'] : ['basta']) {
        expect(promptShape(it.text, p).text).not.toBe(shapeAt(it.text, p))
      }
    }
    // Elifin baştaki hâli yalın hâlidir; soru bağlı hâlini gösterir.
    expect(promptShape('ا', 'basta')).toEqual({ text: '\u200dا', joined: true })
    expect(promptShape('ب', 'basta')).toEqual({ text: 'ب', joined: false })
  })
})
