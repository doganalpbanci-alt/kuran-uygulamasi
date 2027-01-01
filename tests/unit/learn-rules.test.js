import { describe, expect, it } from 'vitest'
import { openContent } from '../../src/lib/learn/content'
import { ruleInfo, sharedLetterNote } from '../../src/lib/learn/curriculum'
import { createState, finishStep, startLesson } from '../../src/lib/learn/progress'
import { exampleAt, introExamples, markedParts, refOf, ruleQuestion, sentItem, unseenWords, wordItem } from '../../src/lib/learn/rules'
import { FORGOT, REMEMBERED, dayOf } from '../../src/lib/learn/schedule'
import { SETTINGS } from '../../src/lib/learn/settings'
import { analyze, echoLetters, raSound } from '../../src/lib/learn/syllables'
import { isReady } from '../../src/lib/learn/thresholds'
import { ruleWord } from '../data/uydurma-kurallar'
import { curriculum, packFor } from './learn-fixture'

// Kelimeler uydurmadır: seyrek harfler ve işaret kodları. Gerçek kelimelerle denetim
// metin paketi ister: scripts/check-rules.mjs.
const [S, Z, D, G] = ['\u062b', '\u0638', '\u0636', '\u063a']
const [A, I, U, SUK, SHD, DAG, CEK, MED] = ['\u064e', '\u0650', '\u064f', '\u0652', '\u0651', '\u0670', '\u0656', '\u0653']
const [AN, IN] = ['\u064b', '\u064d']
const [ALEF, WAW, YA, MAKSURA, LAM, RA, BA] = ['\u0627', '\u0648', '\u06cc', '\u0649', '\u0644', '\u0631', '\u0628']

const split = (text) => analyze(text)?.syllables.map((s) => text.slice(s.start, s.end)) ?? null
const longs = (text) => analyze(text).letters.filter((l) => l.long).map((l) => l.ch)
const rules = curriculum.items.filter((it) => it.type === 'kural')
const rule = (name) => rules.find((it) => it.id === `kural-${name}`)

describe('heceleme', () => {
  it.each([
    ['harekeli harfler', [S + A, Z + I, D + U]],
    ['cezim önceki heceye katılır', [S + A + Z + SUK, D + A]],
    ['uzatan elif, vav, ye, çeker', [S + A + ALEF, Z + U + WAW, D + I + YA, G + CEK + YA]],
    ['âsar ve vav/ye biçimli elif', [S + DAG, Z + DAG + WAW, D + DAG + MAKSURA]],
    ['tenvin ve elif desteği', [S + A, Z + AN + ALEF]],
    ['med işaretli uzun sesten sonra cezim', [S + A + MED + ALEF + Z + SUK, D + A]],
    ['elif cezimliyse uzatmaz', [S + A + ALEF + SUK, Z + I]],
  ])('%s', (_, parts) => {
    expect(split(parts.join(''))).toEqual(parts)
  })

  it('şeddeli harf iki heceye de girer', () => {
    const text = S + A + Z + SHD + A + D + I
    expect(split(text)).toEqual([S + A + Z + SHD + A, Z + SHD + A, D + I])
    expect(analyze(text).syllables.map((s) => [s.from, s.to])).toEqual([[0, 1], [1, 1], [2, 2]])
  })

  it('hangi harfin uzadığını bulur; cezimli vav uzatmaz', () => {
    expect(longs(S + A + ALEF + Z + I)).toEqual([S])
    expect(longs(S + A + WAW + SUK + Z + DAG)).toEqual([Z])
  })

  it.each([
    ['harekesiz harf', S + Z + A],
    ['baştaki harekesiz elif', ALEF + S + SUK + Z + A],
    ['okunmayan elif olabilir: elif, sonra cezim', S + A + ALEF + Z + SUK + D + A],
    ['okunmayan elif olabilir: elif, sonra şedde', S + A + ALEF + Z + SHD + A],
    ['vavdan sonra sondaki elif', S + A + WAW + A + ALEF],
    ['uzatan vavdan sonra elif', S + U + WAW + ALEF],
    ['takının okunmayan lâmı', ALEF + A + LAM + S + SHD + A],
    ['baştaki şedde', S + SHD + A],
    ['art arda iki cezim', S + A + Z + SUK + D + SUK],
    ['iki üstünlü ye', S + AN + YA],
    ['ortada tenvin', S + IN + Z + A],
    ['yeri belirsiz med işareti', S + A + MED + Z + A],
    ['cezimli ve harekeli harf', S + A + Z + SUK + A],
    ['yalnızca Medine yazımında görülen işaret', S + A + '\u06e5'],
    ['durak işareti', S + A + '\u06da'],
    ['kasr işareti', S + A + '\u08d1' + ALEF],
    ['çizgi', S + A + '\u0640' + Z + A],
    ['boşluk', `${S + A} ${Z + A}`],
    ['boş metin', ''],
    ['kelime yok', null],
  ])('emin olunamayan kelime hecelenmez: %s', (_, text) => {
    expect(analyze(text)).toBeNull()
  })

  it('kalkale notu yalnızca cezimli beş harfte çıkar', () => {
    expect(echoLetters(S + A + BA + SUK + D + A)).toEqual([BA])
    expect(echoLetters(BA + A + S + SUK)).toEqual([])
    expect(echoLetters(S + A + BA + SHD + A)).toEqual([])
  })
})

describe('ra', () => {
  const sound = (text) => raSound(analyze(text))
  it.each([
    ['üstün', RA + A + S + A, 'kalin'],
    ['ötre', S + A + RA + U, 'kalin'],
    ['esre', S + A + RA + I, 'ince'],
    ['cezimli, önceki üstün', S + A + RA + SUK + Z + I, 'kalin'],
    ['cezimli, önceki ötre', S + U + RA + SUK + Z + I, 'kalin'],
    ['cezimli, önceki esre', S + A + Z + I + RA + SUK, 'ince'],
    ['baştaki esre geçici olabilir', ALEF + I + RA + SUK + S + I, null],
    ['arkasında kalın harf', S + A + Z + I + RA + SUK + D + A, null],
    ['iki ra ayrı okunuyor', RA + A + RA + I, null],
    ['ra yok', S + A, null],
  ])('%s', (_, text, expected) => {
    expect(sound(text)).toBe(expected)
  })
})

describe('kural dersleri', () => {
  it('15 kuralın her birinde en az 20 kelime, açıklama ve sayfası yazılı kaynak vardır', () => {
    expect(rules).toHaveLength(15)
    for (const it of rules) {
      expect(it.examples.length).toBeGreaterThanOrEqual(20)
      const info = ruleInfo(curriculum, it)
      expect(info).toMatchObject({ title: it.title, body: it.body })
      expect(info.ask).toBeTruthy()
      expect(info.source).toMatch(/, s\. \d/)
    }
    expect(rules.filter((it) => ruleInfo(curriculum, it).hoca).map((it) => it.id)).toEqual(['kural-hemze', 'kural-med-isareti'])
    expect(rule('sedde').body.startsWith(sharedLetterNote(curriculum).text)).toBe(true)
  })

  it('her kural, uydurma kelimesinde kendi işaretini bulur', () => {
    for (const it of rules) {
      for (let n = 0; n < 12; n++) {
        const text = ruleWord(it.id.replace('kural-', ''), n)
        expect(analyze(text)).not.toBeNull()
        expect(markedParts(it, text).length).toBeGreaterThan(0)
      }
    }
  })

  it('uzatan harf, uzattığı harfle birlikte tek bölüm olarak işaretlenir', () => {
    const marked = (name, text) => markedParts(rule(name), text).map((p) => text.slice(p.start, p.end))
    expect(marked('med-elif', S + A + ALEF + Z + I)).toEqual([S + A + ALEF])
    expect(marked('vav-ya-elif', S + A + Z + DAG + MAKSURA)).toEqual([Z + DAG + MAKSURA])
    expect(marked('vav-ya-elif', S + DAG + Z + A)).toEqual([])
    expect(marked('cezm', S + A + Z + SUK + D + A)).toEqual([Z + SUK])
  })

  it('yalnızca yanıtı hesaplanan kurallarda seçenek sorulur; tek doğru seçenek vardır', () => {
    const asked = rules.filter((it) => ruleQuestion(it, ruleWord(it.id.replace('kural-', ''), 1))).map((it) => it.id.replace('kural-', ''))
    expect(asked).toEqual(['ra', 'hemze', 'med-elif', 'med-vav', 'med-ya', 'asar'])
    for (const name of asked.slice(1)) {
      const { options, answer } = ruleQuestion(rule(name), ruleWord(name, 1))
      expect(options.filter((o) => o.id === answer)).toHaveLength(1)
      expect(new Set(options.map((o) => o.text)).size).toBe(options.length)
    }
  })

  it('seçenekteki harf kelimedeki biçimiyle gösterilir; noktasız ye sonrakine bağlanır', () => {
    const { options } = ruleQuestion(rule('asar'), S + DAG + MAKSURA + Z + A)
    expect(options.map((o) => o.text)).toEqual([`${S + DAG}\u200d`, `\u200d${Z + A}`])
  })

  it('uzayan öbür harf yanlış seçenek olmaz; tek seçenek kalırsa ve hesap emin değilse sorulmaz', () => {
    const two = S + A + ALEF + Z + U + WAW + D + A
    const { options, answer } = ruleQuestion(rule('med-elif'), two)
    expect(options.map((o) => o.text)).toEqual([`${S + A}\u200d`, D + A])
    expect(answer).toBe('harf-0')
    expect(ruleQuestion(rule('med-elif'), S + A + ALEF)).toBeNull()
    expect(ruleQuestion(rule('med-elif'), S + A + ALEF + Z)).toBeNull()
    expect(ruleQuestion(rule('med-elif'), S + A + Z + A)).toBeNull()
    // Sondaki he uzatılan zamir olabilir, şeddeli harfin sesi tutulabilir.
    expect(ruleQuestion(rule('med-elif'), S + A + ALEF + '\u0647' + U)).toBeNull()
    expect(ruleQuestion(rule('med-elif'), S + A + ALEF + Z + A + D + SHD + I).options.map((o) => o.text)).toEqual([`${S + A}\u200d`, `${Z + A}\u200d`])
  })

  it('tanıtımda gösterilen kelime hiçbir soruda çıkmaz, kelimeler bitse de', () => {
    for (const it of rules) {
      const shown = introExamples(it)
      expect(shown).toHaveLength(3)
      const fresh = it.examples.length - shown.length
      const asked = Array.from({ length: 60 }, (_, p) => exampleAt(it, p))
      expect(asked.filter((ref) => shown.includes(ref))).toEqual([])
      expect(new Set(asked.slice(0, fresh)).size).toBe(fresh)
      expect([unseenWords(it), unseenWords(it, { x: fresh - 1 }), unseenWords(it, { x: 50 })]).toEqual([fresh, 1, 0])
    }
  })

  it('hocaya gönderilen kural kelimesi, kendi kuralıyla yeniden sorulur', () => {
    const open = openContent(curriculum, packFor(curriculum))
    const ref = rule('sedde').examples[5]
    expect(sentItem(open, wordItem(ref).id)).toEqual({ item: wordItem(ref), asked: 'kural-sedde' })
    expect(sentItem(open, 'harf-0644').asked).toBe('harf-0644')
    expect(sentItem(open, 'kelime-1-1-1')).toBeNull()
  })
})

describe('2. basamak', () => {
  const START = new Date(2026, 0, 5, 20, 0)
  const later = (d) => new Date(2026, 0, 5 + d, 20, 0)
  const open = openContent(curriculum, packFor(curriculum))

  function run(content, days, right) {
    let state = createState(dayOf(START))
    const seen = { shown: new Map(), questions: [], stages: [] }
    for (let d = 0; d < days; d++) {
      const now = later(d)
      state = startLesson(content, state, now, 'gunluk')
      const introduced = new Set()
      while (state.lesson) {
        const step = state.lesson.steps[state.lesson.at]
        const item = content.get(step.i)
        if (item?.type === 'kural') {
          if (step.k === 'tanit') {
            introduced.add(item.id)
            seen.shown.set(item.id, introExamples(item))
          } else seen.questions.push({ step, ref: refOf(item, step), id: item.id, x: state.items[item.id]?.x ?? 0 })
        }
        const ok = step.k === 'soru' && right(step, d)
        state = finishStep(content, state, now, step.k === 'soru' ? { rating: ok ? REMEMBERED : FORGOT, ms: 1500 } : null)
      }
      expect(introduced.size).toBeLessThanOrEqual(1)
      expect(state.log[dayOf(now)]?.load ?? 0).toBeLessThanOrEqual(SETTINGS.dayLimit)
      seen.stages.push(state.stage)
    }
    return { state, seen }
  }

  it('basamaklar sırayla geçilir, 15 kural da öğrenilir; derste gösterilen kelime ölçülmez', () => {
    const { state, seen } = run(open, 130, () => true)
    expect(seen.stages[0]).toBe(1)
    expect(state.stage).toBe(2)
    expect([...seen.stages].sort()).toEqual(seen.stages)
    for (const it of open.items) expect([it.id, isReady(state.items[it.id])]).toEqual([it.id, true])
    expect([...seen.shown.keys()]).toEqual(rules.map((it) => it.id))
    for (const q of seen.questions) expect(seen.shown.get(q.id)).not.toContain(q.ref)
    // Haftalık ölçümde kural yalnızca hiç sorulmamış kelimelerle gelir.
    const measured = seen.questions.filter((q) => q.step.b === 'olcum')
    for (const q of measured) expect(q.step.p).toBeLessThan(open.get(q.id).examples.length - SETTINGS.ruleIntroWords)
  })

  it('kural ancak öncekinin son 10 yeni kelimesinin 9\'u doğruysa açılır', () => {
    const { state, seen } = run(open, 130, (step) => step.i !== 'kural-ra' || step.p % 3 > 0)
    expect([...seen.shown.keys()]).toEqual(['kural-cezm', 'kural-ra'])
    expect(isReady(state.items['kural-ra'])).toBe(false)
  })

  it('paket yokken kurallar kapalıdır, basamak geçilmez, harf dersi yine tamamlanır', () => {
    const { state, seen } = run(openContent(curriculum), 80, () => true)
    expect(seen.shown.size).toBe(0)
    expect(seen.questions).toEqual([])
    expect(state.stage).toBe(1)
    expect(state.lesson).toBeNull()
    expect(Object.values(state.log).filter((row) => row.l).length).toBeGreaterThan(60)
  })
})
