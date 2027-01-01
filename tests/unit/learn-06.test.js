import { describe, expect, it } from 'vitest'
import { applyBackup, createBackup, parseBackup } from '../../src/lib/backup'
import { openContent } from '../../src/lib/learn/content'
import { createState, finishStep, fitLesson, startLesson } from '../../src/lib/learn/progress'
import { refOf } from '../../src/lib/learn/rules'
import { dayOf } from '../../src/lib/learn/schedule'
import { loadState } from '../../src/lib/learn/store'
import before from '../data/ogren-06.json'
import { curriculum, packFor } from './learn-fixture'

// 06 sürümünün içeriğiyle üretilen kayıt, bu sürümün içeriğiyle açılır.
const pack = packFor(curriculum)
const old = openContent({ items: before.items }, pack)
const now = openContent(curriculum, pack)
const KEY = 'quran-app:learn'
const evening = (d) => new Date(2026, 0, 5 + d, 20)

/** `days` gün çalışılmış, ertesi günün dersi `steps` adım ilerlemiş kayıt. */
function record(days, steps, right) {
  let state = createState(dayOf(evening(0)))
  for (let d = 0; d <= days; d++) {
    state = startLesson(old, state, evening(d), 'gunluk')
    for (let n = 0; state.lesson && (d < days || n < steps); n++) {
      const step = state.lesson.steps[state.lesson.at]
      state = finishStep(old, state, evening(d), step.k === 'soru' ? { rating: right(step) ? 3 : 1, ms: 1500 } : null)
    }
  }
  return state
}

describe('06 sürümündeki kayıt', () => {
  it.each([
    ['2. basamağın ortası, yarım ders', 75, 3, () => true],
    ['kelimeleri biten kural (baştan sorulan)', 110, 3, (s) => s.i !== 'kural-ra' || s.p % 2 > 0],
    ['iki basamak da bitmiş', 130, 2, () => true],
  ])('%s: kayıpsız açılır, yarım ders aynı kelimelerle sürer, yeni sürümde ilerler', async (_, days, steps, right) => {
    const state = record(days, steps, right)
    expect(state.lesson).not.toBeNull()
    if (days === 110) expect(state.items['kural-ra'].x).toBeGreaterThan(17)
    const raw = JSON.stringify({ v: 1, ...state })
    localStorage.setItem(KEY, raw)
    const backup = await createBackup(evening(days))
    localStorage.removeItem(KEY)
    applyBackup(await parseBackup(backup.text))
    expect(localStorage.getItem(KEY)).toBe(raw)
    const loaded = loadState(evening(days), dayOf(evening(days)))
    expect(loaded.status).toBe('ok')
    expect(loaded.state).toEqual(state)
    expect(fitLesson(now, loaded.state)).toEqual(state) // Hiçbir adım ya da yanıt atılmaz.
    for (const s of state.lesson.steps) {
      if (s.k === 'soru' && s.p < 17 && !old.get(s.i).text) expect(refOf(now.get(s.i), s)).toBe(refOf(old.get(s.i), s))
    }
    let next = loaded.state
    for (let d = days; d < days + 12; d++) {
      next = startLesson(now, next, evening(d), 'gunluk')
      while (next.lesson) next = finishStep(now, next, evening(d), next.lesson.steps[next.lesson.at].k === 'soru' ? { rating: 3, ms: 1500 } : null)
    }
    for (const id of Object.keys(state.items)) {
      expect(next.items[id]).toBeDefined()
      if (state.items[id].learned !== null) expect(next.items[id].learned).toBe(state.items[id].learned)
    }
    if (days === 130) expect(next.items['kural-okunmayan-bas']).toBeDefined()
  })
})
