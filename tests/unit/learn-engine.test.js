import { describe, expect, it, vi } from 'vitest'
import { openContent } from '../../src/lib/learn/content'
import { backlogSeconds, dueItems, isHalted, itemSeconds, optionsFor } from '../../src/lib/learn/lesson'
import {
  askAgain, canResume, createState, finishStep, fitLesson, nextDueDay, previewLesson, ratingFor, startLesson,
} from '../../src/lib/learn/progress'
import { FORGOT, HARD, REMEMBERED, dateOf, dayOf, review } from '../../src/lib/learn/schedule'
import { SETTINGS } from '../../src/lib/learn/settings'
import { isLearned, isReady, isSurahLearned, recordAnswer } from '../../src/lib/learn/thresholds'
import { bigContent, curriculum, packFor, sample } from './learn-fixture'

// Uzun benzetimler yavaş makinede (CI) varsayılan 5 saniyeyi aşabiliyor.
vi.setConfig({ testTimeout: 30_000 })

const START = new Date(2026, 0, 5, 20, 0) // pazartesi, yerel saat
const later = (days, minutes = 0) =>
  new Date(START.getFullYear(), START.getMonth(), START.getDate() + days, 20, minutes)
const open = openContent(sample, packFor(sample))
const D0 = dayOf(START)

/** Dersi sonuna kadar (ya da `limit` adım) yürütür. */
function play(content, state, now, right = () => true, limit = Infinity, ms = 1500) {
  for (let n = 0; state.lesson && n < limit; n++) {
    const { steps, at } = state.lesson
    const step = steps[at]
    const ok = step.k === 'soru' && right(step, now)
    state = finishStep(content, state, now, step.k === 'soru' ? { rating: ok ? REMEMBERED : FORGOT, ms } : null)
  }
  return state
}
const lesson = (content, state, now, right, kind = 'gunluk') =>
  play(content, startLesson(content, state, now, kind), now, right)

describe('60 günlük sanal kullanım', () => {
  const big = bigContent()
  const contents = { örnek: open, 'örnek, paketsiz': openContent(sample), büyük: openContent(big.data, big.pack) }
  const everyDay = () => true
  const scenarios = {
    düzenli: [everyDay, (s, now) => (s.i.length * 7 + dayOf(now) * 13 + s.p * 5) % 10 !== 0],
    'atlanan günler': [(d) => ![2, 3, 6].includes(d % 7), (s, now) => (dayOf(now) + s.p) % 6 !== 0],
    'iki haftalık ara': [(d) => d < 25 || d >= 39, () => true],
    'hep yanlış': [everyDay, () => false],
    'hep doğru': [everyDay, () => true],
  }

  for (const [contentName, content] of Object.entries(contents)) {
    for (const [name, [comes, right]] of Object.entries(scenarios)) {
      it(`${name} (${contentName} içerik): yük sınırı aşılmaz, takılan öge yok`, () => {
        let state = createState(D0)
        let maxLoad = 0
        for (let d = 0; d < 60; d++) {
          if (!comes(d)) continue
          const now = later(d)
          const day = dayOf(now)
          let load = 0
          // Aynı gün üç ders: tam, kısa, yine tam.
          for (const kind of ['gunluk', 'kisa', 'gunluk']) {
            state = startLesson(content, state, now, kind)
            while (state.lesson) {
              const step = state.lesson.steps[state.lesson.at]
              const type = content.get(step.i)?.type
              load += SETTINGS.seconds[step.k === 'soru' ? type : step.k]
              state = play(content, state, now, right, 1)
            }
          }
          expect(load).toBeLessThanOrEqual(900)
          expect(state.log[day]?.load ?? 0).toBe(load)
          maxLoad = Math.max(maxLoad, load)
          // Gelecekteki tekrar en çok sınır kadar uzaktadır.
          for (const r of Object.values(state.items)) {
            expect(r.card.due).toBeGreaterThan(day - 60)
            expect(r.card.due - day).toBeLessThanOrEqual(SETTINGS.maxInterval)
          }
        }
        expect(maxLoad).toBeGreaterThan(0)

        // Takılı kalan yok: son gün zamanı gelmiş her öge, sıradaki günlerde sorulur.
        const waiting = new Set(dueItems(content, state, dayOf(later(60))).map((it) => it.id))
        for (let d = 60; d < 75 && waiting.size; d++) {
          let s = startLesson(content, state, later(d), 'gunluk')
          while (s.lesson) {
            waiting.delete(s.lesson.steps[s.lesson.at].i)
            s = play(content, s, later(d), right, 1)
          }
          state = s
        }
        expect([...waiting]).toEqual([])

        const learned = Object.values(state.items).filter(isLearned).length
        if (name === 'hep yanlış') {
          expect(learned).toBe(0)
          expect(state.stage).toBe(1)
          // Hiçbir ön koşul sağlanmadı: yalnızca ilk harfler açıktır ve her gün sorulur.
          expect(Object.keys(state.items)).toHaveLength(4)
        } else if (contentName !== 'büyük') {
          expect(learned).toBe(content.items.filter((it) => content.usable(it.id)).length)
        } else {
          expect(learned).toBeGreaterThan(60)
        }
      })
    }
  }

  it.each([['hızlı', 1500], ['yavaş', 4000]])(
    '%s ama doğru okuyan her ögeye ulaşır; gizli öge yolu kapatmaz',
    (_, ms) => {
      const { data, pack } = bigContent()
      const [s, v] = data.items.find((it) => it.id === 'r2').examples[0].split(':')
      pack.verses[`${s}:${v}`][0] = 'بْ '
      const content = openContent(data, pack)
      let state = createState(D0)
      for (let d = 0; d < 250; d++) {
        state = play(content, startLesson(content, state, later(d), 'gunluk'), later(d), undefined, Infinity, ms)
      }
      const closed = data.items.filter((it) => !state.items[it.id]).map((it) => it.id)
      expect(closed).toEqual(content.rejected)
      expect(closed).toEqual(['r2', 'r3', 'r4', 'r5'])
      expect(state.stage).toBe(4)
      expect(data.items.filter((it) => it.type === 'anlam' && it.stage === 3).every((it) => isLearned(state.items[it.id]))).toBe(true)
      // Yavaş okunan harf ilerlemeyi durdurmaz ama "öğrenildi" sayılmaz.
      expect(isLearned(state.items.h0)).toBe(ms < 3000)
    },
  )

  it('hep doğru gidince basamaklar sırayla açılır; anlam 3. basamaktan önce gelmez', () => {
    const content = contents.büyük
    let state = createState(D0)
    const stages = []
    for (let d = 0; d < 150; d++) {
      state = lesson(content, state, later(d))
      stages.push(state.stage)
      if (state.stage < 3) {
        expect(Object.keys(state.items).some((id) => id.startsWith('m'))).toBe(false)
      }
      const news = Object.entries(state.items).filter(([id, r]) => id.startsWith('m') && r.card.r === 1)
      expect(news.filter(([, r]) => r.t.d === dayOf(later(d))).length).toBeLessThanOrEqual(3)
    }
    expect(stages).toEqual([...stages].sort())
    expect(state.stage).toBeGreaterThanOrEqual(3)
  })
})

describe('1. basamak müfredatıyla 60 gün', () => {
  const first = { ...curriculum, items: curriculum.items.filter((it) => it.stage === 1) }
  const contents = { paketli: openContent(first, packFor(first)), paketsiz: openContent(first) }
  const isWord = (content, step) => content.get(step.i)?.type === 'kelime'
  const answers = {
    'hep doğru': () => true,
    'onda biri yanlış': (s, now) => (s.i.length * 7 + dayOf(now) * 13 + s.p * 5) % 10 !== 0,
  }
  for (const [name, content] of Object.entries(contents)) {
    it.each(Object.entries(answers))(`${name}, %s: günde en çok 4 yeni kelime ve 15 dakika`, (answer, right) => {
      let state = createState(D0)
      let words = 0
      let most = 0
      for (let d = 0; d < 60; d++) {
        const now = later(d)
        let fresh = 0
        for (const kind of ['gunluk', 'kisa', 'gunluk']) {
          state = startLesson(content, state, now, kind)
          while (state.lesson) {
            const step = state.lesson.steps[state.lesson.at]
            if (step.k === 'soru' && isWord(content, step) && !state.items[step.i]) fresh++
            state = play(content, state, now, right, 1)
          }
        }
        expect(fresh).toBeLessThanOrEqual(SETTINGS.newWordsPerDay)
        expect(state.log[dayOf(now)]?.load ?? 0).toBeLessThanOrEqual(900)
        words += fresh
        most = Math.max(most, fresh)
      }
      expect(SETTINGS.newWordsPerDay).toBe(4)
      expect(most).toBe(name === 'paketli' ? 4 : 0)
      if (answer === 'hep doğru') {
        // Sınır ilerlemeyi durdurmaz: 60 günde basamağın tamamına ulaşılır.
        expect(content.items.filter((it) => content.usable(it.id) && !state.items[it.id])).toEqual([])
        expect(words).toBe(name === 'paketli' ? 56 : 0)
      }
      expect(state.stage).toBe(1)
    })
  }

  it('ilk yayımla tutulmuş kayıt yeni içerikte kayıpsız sürer', () => {
    let state = createState(D0)
    for (let d = 0; d < 12; d++) state = lesson(open, state, later(d))
    state = play(open, startLesson(open, state, later(12), 'gunluk'), later(12), undefined, 2)
    const content = contents.paketli
    expect(fitLesson(content, state)).toBe(state)
    expect(optionsFor(content, state, startLesson(open, createState(D0), START, 'gunluk').lesson, 4)).toHaveLength(4)
    const before = structuredClone(state.items)
    const after = play(content, state, later(12))
    for (const [id, r] of Object.entries(before)) {
      expect(content.get(id)).toBeTruthy()
      expect(after.items[id].learned).toBe(r.learned)
      expect(after.items[id].card.r).toBeGreaterThanOrEqual(r.card.r)
    }
    expect(after.log[D0]).toEqual(state.log[D0])
    const next = previewLesson(content, after, later(13), 'gunluk')
    expect(next.steps.some((s) => s.k === 'tanit' && s.i === 'hece-0627-064E')).toBe(true)
  })

  it('hocanın "tekrar çalış" dediği öge aynı gün yeniden sorulur; başka hiçbir şey değişmez', () => {
    const content = contents.paketsiz
    let state = createState(D0)
    for (let d = 0; d < 6; d++) state = lesson(content, state, later(d))
    const day = dayOf(later(5))
    const [id, record] = Object.entries(state.items).find(([, r]) => r.card.due > day + 1)
    expect(previewLesson(content, state, later(5, 30), 'kisa')).toBeNull()
    const asked = askAgain(state, id, later(5, 30))
    expect(asked.items[id]).toEqual({ ...record, card: { ...record.card, due: day } })
    expect(previewLesson(content, asked, later(5, 30), 'kisa').steps.map((s) => s.i)).toContain(id)
    expect(askAgain(state, 'harf-0638', later(5))).toBe(state)
    const answered = lesson(content, asked, later(5, 30), undefined, 'kisa')
    expect(answered.items[id].card.due).toBeGreaterThan(day)
  })
})

describe('günlük ders', () => {
  it('ilk gün harfleri tanıtır, ertesi gün onları tekrar eder', () => {
    const first = previewLesson(open, createState(D0), START, 'gunluk')
    expect(new Set(first.steps.map((s) => s.b))).toEqual(new Set(['yeni']))
    expect(first.steps.filter((s) => s.k === 'tanit').map((s) => s.i)).toEqual(
      ['harf-0627', 'harf-0644', 'harf-0645', 'harf-0646'])
    expect(first.steps.filter((s) => s.k === 'soru')).toHaveLength(12)

    const state = lesson(open, createState(D0), START)
    const second = previewLesson(open, state, later(1), 'gunluk')
    expect(second.steps.filter((s) => s.b === 'isinma').map((s) => s.i)).toEqual(
      expect.arrayContaining(Object.keys(state.items)))
  })

  it('bölümler sırayla ve sürelerini aşmadan gelir; okunan ayet sonda dinlenir', () => {
    let state = createState(D0)
    let full = null
    for (let d = 0; d < 30 && !full; d++) {
      const plan = previewLesson(open, state, later(d), 'gunluk')
      if (plan?.steps.some((s) => s.b === 'okuma')) full = plan
      state = lesson(open, state, later(d))
    }
    const order = ['isinma', 'yeni', 'olcum', 'okuma', 'anlama', 'dinleme']
    const at = full.steps.map((s) => order.indexOf(s.b))
    expect(at).toEqual([...at].sort())
    expect(full.steps.at(-1).k).toBe('dinle')
    expect(full.steps.some((s) => s.i && open.get(s.i).ref?.startsWith(`${full.steps.at(-1).v}:`))).toBe(true)
    expect(full.sec).toBeLessThanOrEqual(900)
  })

  it('dinleme günden güne başka ayete geçer', () => {
    let state = createState(D0)
    const heard = new Set()
    for (let d = 0; d < 20; d++) {
      state = startLesson(open, state, later(d), 'gunluk')
      const step = state.lesson.steps.at(-1)
      if (step.k === 'dinle') heard.add(step.v)
      state = play(open, state, later(d))
    }
    expect(heard.size).toBe(5)
  })

  it('gösterilmemiş öge, yeterince gösterilmiş öge varken seçenek olmaz; en az üç seçenek vardır', () => {
    // İkinci akışta bir harf hep yanlış: heceler parça parça, ayrı günlerde açılır.
    for (const right of [() => true, (s) => s.i !== 'harf-0645']) {
      let state = createState(D0)
      const shown = new Set()
      let strict = 0
      for (let d = 0; d < 8; d++) {
        state = startLesson(open, state, later(d), 'gunluk')
        while (state.lesson) {
          const step = state.lesson.steps[state.lesson.at]
          const type = open.get(step.i)?.type
          if (step.k === 'tanit') shown.add(step.i)
          if (step.k === 'soru' && type !== 'kelime') {
            const options = optionsFor(open, state, state.lesson, state.lesson.at)
            expect(options).toContain(step.i)
            const known = [...shown].filter((id) => open.get(id).type === type)
            const unseen = options.filter((id) => !shown.has(id))
            expect(new Set(options).size).toBe(Math.min(4, Math.max(3, known.length)))
            expect(unseen).toHaveLength(Math.max(0, 3 - known.length))
            if (type === 'hece' && known.length >= 3) strict++
          }
          state = play(open, state, later(d), right, 1)
        }
      }
      expect(strict).toBeGreaterThan(0)
    }
  })

  it('kısa ders 3 dakikayı aşmaz ve yeni öge açmaz', () => {
    const big = bigContent()
    const content = openContent(big.data, big.pack)
    let state = createState(D0)
    for (let d = 0; d < 20; d++) state = lesson(content, state, later(d))
    const before = Object.keys(state.items).length
    const plan = previewLesson(content, state, later(30), 'kisa')
    expect(plan.sec).toBeLessThanOrEqual(180)
    expect(plan.sec).toBeGreaterThan(120)
    // Yanlışların tekrarı da 3 dakikanın içindedir.
    const after = lesson(content, state, later(30), () => false, 'kisa')
    expect(after.log[dayOf(later(30))].load).toBeLessThanOrEqual(180)
    expect(Object.keys(after.items)).toHaveLength(before)
  })

  it('haftada bir ders yeni konusuzdur ve ölçüm içerir', () => {
    const big = bigContent()
    const content = openContent(big.data, big.pack)
    let state = createState(D0)
    const measured = []
    for (let d = 0; d < 29; d++) {
      state = startLesson(content, state, later(d), 'gunluk')
      const fresh = state.lesson.steps.some((s) => s.i && !state.items[s.i])
      if (state.lesson.steps.some((s) => s.b === 'olcum')) {
        measured.push(d)
        expect(fresh).toBe(false)
      }
      state = play(content, state, later(d))
      if (measured.at(-1) === d) expect(state.log[dayOf(later(d))].m[0]).toBeGreaterThan(0)
    }
    expect(measured).toEqual([7, 14, 21, 28])
  })

  it('uzun aradan sonra birikim günlere yayılır; eriyene kadar yeni konu durur', () => {
    const big = bigContent()
    const content = openContent(big.data, big.pack)
    let state = createState(D0)
    for (let d = 0; d < 45; d++) state = lesson(content, state, later(d))
    const back = 45 + 60
    const start = backlogSeconds(content, state, dayOf(later(back)))
    expect(isHalted(content, state, dayOf(later(back)))).toBe(true)
    let halted = 0
    let resumed = false
    for (let d = back; d < back + 20 && !resumed; d++) {
      const day = dayOf(later(d))
      const stop = isHalted(content, state, day)
      const before = Object.keys(state.items).length
      state = lesson(content, state, later(d))
      expect(state.log[day].load).toBeLessThanOrEqual(900)
      if (stop) {
        halted++
        expect(Object.keys(state.items)).toHaveLength(before)
      } else resumed = Object.keys(state.items).length > before
    }
    expect(start).toBeGreaterThan(900)
    expect(halted).toBeGreaterThanOrEqual(1)
    expect(resumed).toBe(true)
  })

  it('aynı gün ikinci ders yeni konu vermez; iş yoksa ders kurulmaz', () => {
    const state = lesson(open, createState(D0), START)
    expect(state.last).toMatchObject({ day: D0, n: 12, ok: 12, neu: 4 })
    expect(previewLesson(open, state, later(0, 30), 'gunluk')).toBeNull()
    expect(startLesson(open, state, later(0, 30), 'gunluk')).toBe(state)
    expect(nextDueDay(open, state)).toBe(D0 + 1)
  })

  it('çok kelime bilinse de ikinci ders yalnızca kalan tekrarlardır', () => {
    const big = bigContent()
    const content = openContent(big.data, big.pack)
    let state = createState(D0)
    let checked = 0
    for (let d = 0; d < 60; d++) {
      state = lesson(content, state, later(d))
      const day = dayOf(later(d))
      const second = previewLesson(content, state, later(d, 30), 'gunluk')
      for (const s of second?.steps ?? []) if (s.i) expect(state.items[s.i].card.due).toBeLessThanOrEqual(day)
      if (!second) checked++
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('kısa dersten sonra aynı gün tam ders yapılabilir', () => {
    let state = lesson(open, createState(D0), START)
    state = lesson(open, state, later(1), undefined, 'kisa')
    state = lesson(open, state, later(2), undefined, 'kisa')
    const plan = previewLesson(open, state, later(2, 30), 'gunluk')
    expect(plan.steps.some((s) => s.b === 'yeni')).toBe(true)
  })

  it('yanlış, dersin sonunda bir kez daha sorulur', () => {
    let state = startLesson(open, createState(D0), START, 'gunluk')
    const size = state.lesson.steps.length
    state = play(open, state, START, () => false, 5)
    expect(state.lesson.steps).toHaveLength(size + 1)
    state = play(open, state, START, () => false)
    expect(state.last.n).toBe(24)
  })
})

describe('yarıda kalan ders ve gece yarısı', () => {
  const half = play(open, startLesson(open, createState(D0), START, 'gunluk'), START, undefined, 6)

  it('kayıttan okununca aynı adımdan, aynı seçeneklerle sürer', () => {
    const loaded = JSON.parse(JSON.stringify(half))
    expect(loaded.lesson.at).toBe(6)
    expect(startLesson(open, loaded, later(0, 90), 'gunluk').lesson.at).toBe(6)
    expect(optionsFor(open, loaded, loaded.lesson, 6)).toEqual(optionsFor(open, half, half.lesson, 6))
  })

  it('gece yarısını geçen ders başladığı güne yazılır', () => {
    const night = new Date(2026, 0, 5, 23, 55)
    const after = new Date(2026, 0, 6, 0, 10)
    let state = play(open, startLesson(open, createState(D0), night, 'gunluk'), night, undefined, 6)
    expect(canResume(state, after)).toBe(true)
    state = play(open, state, after)
    expect(Object.keys(state.log)).toEqual([String(D0)])
    expect(state.log[D0].l).toBe(1)
    expect(Object.values(state.items).every((r) => r.card.last === D0)).toBe(true)
    // Yeni gün kendi dersini alır.
    const morning = new Date(2026, 0, 6, 8)
    expect(previewLesson(open, state, morning, 'gunluk').steps[0].b).toBe('isinma')
    // Ama hemen değil: 15 dakika arayla iki ders "iki ayrı gün" sayılmamalı.
    expect(previewLesson(open, state, after, 'gunluk')).toBeNull()
    expect(startLesson(open, state, after, 'gunluk')).toBe(state)
  })

  it('ertesi güne kalan yarım ders kapanır; verilen yanıtlar durur', () => {
    const next = later(1)
    expect(canResume(half, next)).toBe(false)
    const state = startLesson(open, half, next, 'gunluk')
    expect(state.lesson.day).toBe(D0 + 1)
    expect(state.log[D0]).toMatchObject({ half: 1, l: 0, q: 2 })
    expect(Object.keys(state.items)).toHaveLength(2)
    // Dün tanıtılıp sorulmayan harfler yeniden yeni sayılır.
    expect(state.lesson.steps.filter((s) => s.k === 'tanit')).toHaveLength(2)
  })

  it('içerikten kalkan ya da paketi olmayan adımlar atlanır', () => {
    let state = createState(D0)
    let d = 0
    while (!state.lesson?.steps.some((s) => s.b === 'okuma')) {
      state = startLesson(open, play(open, state, later(d)), later(++d), 'gunluk')
    }
    const bare = openContent(sample)
    const fitted = fitLesson(bare, state)
    for (const s of fitted.lesson?.steps ?? []) expect(bare.usable(s.i)).toBe(true)
    expect(fitLesson(open, state)).toBe(state)
  })
})

describe('"öğrendim" eşikleri', () => {
  const run = (type, answers) =>
    answers.reduce((r, [day, rating, ms = 1000, p = 0]) => recordAnswer(r, { type, day, rating, ms, p }), null)
  const letter = (day, ms = 1000, rating = 3) => [0, 1, 2].map((p) => [day, rating, ms, p])

  it('harf: üç konum, iki ayrı gün, yaklaşık 3 saniye', () => {
    expect(isLearned(run('harf', letter(1)))).toBe(false)
    expect(isLearned(run('harf', [...letter(1), ...letter(1)]))).toBe(false)
    expect(isLearned(run('harf', [...letter(1), ...letter(2)]))).toBe(true)
    expect(isLearned(run('harf', [...letter(1), ...letter(2).slice(0, 2)]))).toBe(false)
    const slow = run('harf', [...letter(1, 4000), ...letter(2, 4000)])
    expect([isLearned(slow), isReady(slow)]).toEqual([false, true])
    expect(isLearned(run('harf', [...letter(1), [2, 1, 0, 0], ...letter(2)]))).toBe(false)
  })

  it('kural: ilk kez görülen son 10 kelimenin 9\'u', () => {
    const rule = (results) => run('kural', results.map((ok, p) => [1 + Math.floor(p / 5), ok ? 3 : 1, 1000, p]))
    const nine = [1, 1, 0, 1, 1, 1, 1, 1, 1, 1]
    expect(isLearned(rule(nine))).toBe(true)
    expect(isReady(rule(nine.slice(0, 9)))).toBe(false)
    expect(isLearned(rule([0, ...nine.slice(1)]))).toBe(false)
    // Yanlışın aynı dersteki tekrarı ölçüme girmez.
    expect(run('kural', [[1, 1, 0, 0], [1, 3, 0, 0]]).w).toEqual([0])
  })

  it('anlam: en az 7 gün aradan sonra ilk hatırlama', () => {
    expect(isLearned(run('anlam', [[1, 3], [7, 3]]))).toBe(false)
    expect(isLearned(run('anlam', [[1, 3], [8, 3]]))).toBe(true)
    expect(isLearned(run('anlam', [[1, 3], [8, 1], [8, 3]]))).toBe(false)
  })

  it('sure: akıcı okuma ve anlamların en az %90\'ı', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, type: 'anlam', ref: `112:1:${i + 1}` }))
    const known = (n) => ({ items: Object.fromEntries(items.slice(0, n).map((it) => [it.id, { learned: 5 }])) })
    expect(isSurahLearned({ items }, known(9), 112, true)).toBe(true)
    expect(isSurahLearned({ items }, known(8), 112, true)).toBe(false)
    expect(isSurahLearned({ items }, known(10), 112, false)).toBe(false)
  })

  it('yanıt süresi dereceyi belirler', () => {
    expect([ratingFor(true, 2000), ratingFor(true, 7000), ratingFor(false, 500)]).toEqual([REMEMBERED, HARD, FORGOT])
  })
})

describe('tekrar zamanı', () => {
  it('unutulan yarın, hatırlanan giderek seyrek gelir; aralık sınırlıdır', () => {
    let card = null
    let day = 100
    const gaps = []
    for (let i = 0; i < 6; i++) {
      card = review(card, REMEMBERED, day, SETTINGS.maxInterval)
      gaps.push(card.due - day)
      day = card.due
    }
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b))
    expect(gaps[1]).toBeGreaterThan(gaps[0])
    expect(gaps.at(-1)).toBe(SETTINGS.maxInterval)
    expect(review(card, FORGOT, day, SETTINGS.maxInterval).due - day).toBeLessThan(gaps.at(-1) / 10)
  })

  it('zamanı gelmeden doğru yanıt tekrar gününü değiştirmez, yanlış öne çeker', () => {
    const base = [1, 2].reduce((r, day) => recordAnswer(r, { type: 'kelime', day, rating: 3, ms: 1, p: 0 }), null)
    expect(base.card.due).toBeGreaterThan(3)
    expect(recordAnswer(base, { type: 'kelime', day: 3, rating: 3, ms: 1, p: 0 }).card).toEqual(base.card)
    expect(recordAnswer(base, { type: 'kelime', day: 3, rating: 1, ms: 1, p: 0 }).card).toMatchObject({ last: 3, due: 4 })
    // Çok iyi bilinen öge de unutulunca ertesi gün gelir.
    let known = base
    for (let i = 0; i < 6; i++) known = recordAnswer(known, { type: 'kelime', day: known.card.due, rating: 3, ms: 1, p: 0 })
    const { due } = known.card
    expect(recordAnswer(known, { type: 'kelime', day: due, rating: 1, ms: 1, p: 0 }).card.due).toBe(due + 1)
    // Anlam eşiğindeki 7 gün, araya giren alıştırmadan sayılır.
    const meaning = [1, 2, 8].reduce((r, day) => recordAnswer(r, { type: 'anlam', day, rating: 3, ms: 1, p: 0 }), null)
    expect(isLearned(meaning)).toBe(false)
  })

  it('gün içindeki yanıtlar tek tekrar sayılır; en kötüsü geçerlidir', () => {
    const first = recordAnswer(null, { type: 'hece', day: 1, rating: 3, ms: 1, p: 0 })
    const again = recordAnswer(first, { type: 'hece', day: 1, rating: 1, ms: 1, p: 0 })
    expect(again.card).toEqual(review(null, FORGOT, 1, 1))
    expect(again.card.r).toBe(1)
  })

  it('saat yanlışken başlayan kullanımda ölçüm günü kaybolmaz', () => {
    let state = createState(D0 + 1500)
    let measured = 0
    for (let d = 0; d < 22; d++) {
      state = lesson(open, state, later(d))
      if (state.log[dayOf(later(d))]?.m) measured++
    }
    expect(state.measured).toBeLessThanOrEqual(dayOf(later(22)))
    expect(measured).toBeGreaterThanOrEqual(2)
  })

  it('saat yanlışken kaydedilen öge takılı kalmaz', () => {
    const future = recordAnswer(null, { type: 'hece', day: 5000, rating: 3, ms: 1, p: 0 })
    const state = { ...createState(100), items: { 'hece-0644-064E': future } }
    expect(dueItems(open, state, 100)).toHaveLength(1)
    const fixed = recordAnswer(future, { type: 'hece', day: 100, rating: 3, ms: 1, p: 0 })
    expect(fixed.card.last).toBe(100)
    expect(fixed.card.due).toBeLessThan(110)
    // Önceden bilinen ögede de yanlış günün şişirdiği aralık kalmaz.
    const run = (days) => days.reduce((r, day) => recordAnswer(r, { type: 'hece', day, rating: 3, ms: 1, p: 0 }), null)
    expect(run([100, 101, 500, 102]).card.due).toBeLessThan(150)
  })

  it('gün, yerel takvim günüdür', () => {
    expect(dayOf(new Date(2026, 2, 29, 23, 59)) + 1).toBe(dayOf(new Date(2026, 2, 30, 0, 1)))
    expect(dateOf(D0).getDate()).toBe(5)
  })
})

describe('özet günlük', () => {
  it('hatırlama oranını, karışan ikilileri ve birikimi tutar', () => {
    let state = lesson(open, createState(D0), START)
    expect(state.log[D0]).toMatchObject({ l: 1, rev: 0, neu: 4, q: 12, ok: 12, due: 0 })
    state = startLesson(open, state, later(1), 'gunluk')
    const step = state.lesson.steps[0]
    const options = optionsFor(open, state, state.lesson, 0)
    const chosen = options.find((id) => id !== step.i)
    state = finishStep(open, state, later(1), { rating: FORGOT, ms: 900, options, chosen })
    const row = state.log[D0 + 1]
    expect(row.x[[step.i, chosen].sort().join('|')]).toEqual([1, 1])
    expect(row.due).toBe(4 * itemSeconds(open.get('harf-0644'), {}))
    state = play(open, state, later(1))
    expect(state.log[D0 + 1]).toMatchObject({ rev: 4, rem: 3 })
  })

  it('yeniden sorulan adım ölçümü ve ikilileri iyi göstermez', () => {
    let state = createState(D0)
    for (let d = 0; d < 7; d++) state = lesson(open, state, later(d))
    state = startLesson(open, state, later(7), 'gunluk')
    expect(state.lesson.measure).toBe(true)
    const asked = state.lesson.steps.filter((s) => s.b === 'olcum').length
    while (state.lesson) {
      const { steps, at } = state.lesson
      const step = steps[at]
      const options = step.b === 'olcum' ? [step.i, 'x'] : undefined
      const wrong = !step.r
      state = finishStep(open, state, later(7), step.k === 'soru'
        ? { rating: wrong ? FORGOT : REMEMBERED, ms: 1000, options, chosen: wrong ? 'x' : step.i } : null)
    }
    const row = state.log[D0 + 7]
    expect(row.ok).toBeGreaterThan(0)
    expect(row.m).toEqual([asked, 0])
    expect(Object.values(row.x).every(([n, wrong]) => n === wrong)).toBe(true)
  })

  it('ölçülecek öge yoksa ölçüm atlanmaz, sonraki güne kalır', () => {
    let state = createState(D0)
    for (let d = 0; d < 3; d++) state = lesson(open, state, later(d))
    const back = 200 // her şeyin zamanı gelmiş
    state = lesson(open, state, later(back))
    expect(state.log[D0 + back].m).toBeUndefined()
    expect(state.measured).toBe(D0)
    for (let d = 1; d < 4 && state.measured === D0; d++) state = lesson(open, state, later(back + d))
    expect(state.measured).toBeGreaterThan(D0 + back)
    expect(state.log[state.measured].m[0]).toBeGreaterThan(0)
  })

  it('yarıda bırakılan ölçüm ertesi gün yeniden gelir', () => {
    let state = createState(D0)
    for (let d = 0; d < 7; d++) state = lesson(open, state, later(d))
    state = play(open, startLesson(open, state, later(7), 'gunluk'), later(7), undefined, 1)
    expect(startLesson(open, state, later(8), 'gunluk').lesson.measure).toBe(true)
  })

  it('saat bir kez ileri kayınca günlük ayrıntısı silinmez', () => {
    let state = createState(D0)
    for (let d = 0; d < 5; d++) state = lesson(open, state, later(d))
    state = startLesson(open, state, later(400), 'gunluk')
    expect(Object.keys(state.log)).toEqual(expect.arrayContaining([String(D0), String(D0 + 4)]))
  })

  it('uzun kullanımda küçük kalır; eski günler haftalık toplama iner', () => {
    const big = bigContent()
    const content = openContent(big.data, big.pack)
    let state = createState(D0)
    let questions = 0
    for (let d = 0; d < 200; d++) {
      const now = later(d)
      state = startLesson(content, state, now, 'gunluk')
      while (state.lesson) {
        const { steps, at } = state.lesson
        const step = steps[at]
        if (step.k !== 'soru') { state = finishStep(content, state, now); continue }
        questions++
        const auto = ['harf', 'hece'].includes(content.get(step.i).type)
        const options = auto ? optionsFor(content, state, state.lesson, at) : undefined
        const wrong = questions % 7 === 0
        state = finishStep(content, state, now, {
          rating: wrong ? FORGOT : REMEMBERED, ms: 1500, options,
          chosen: wrong ? options?.find((id) => id !== step.i) : step.i,
        })
      }
    }
    expect(Object.keys(state.log).length).toBeLessThanOrEqual(SETTINGS.logDays + 2)
    const rows = [...Object.values(state.log), ...Object.values(state.weeks)]
    expect(rows.reduce((n, r) => n + r.q, 0)).toBe(questions)
    expect(JSON.stringify(state).length).toBeLessThan(300_000)
  })
})
