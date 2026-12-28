import { describe, expect, it } from 'vitest'
import { applyBackup, createBackup, isBackupDue, parseBackup, summarize } from '../../src/lib/backup'
import { openContent } from '../../src/lib/learn/content'
import { createState, finishStep, startLesson } from '../../src/lib/learn/progress'
import { dayOf } from '../../src/lib/learn/schedule'
import { addReport, getReports, loadState, saveState } from '../../src/lib/learn/store'
import { packFor, sample } from './learn-fixture'

const KEY = 'quran-app:learn'
const now = new Date(2026, 0, 5, 20)
const day = dayOf(now)
const open = openContent(sample, packFor(sample))
const load = () => loadState(now, day)

/** Yarıda kalmış bir ders: öge, günlük ve ders kaydı doludur. */
function halfway() {
  let state = startLesson(open, createState(day), now, 'gunluk')
  for (let i = 0; i < 7; i++) {
    const q = state.lesson.steps[state.lesson.at].k === 'soru'
    state = finishStep(open, state, now, q ? { rating: 3, ms: 1234.5, options: ['harf-0627', 'harf-0644'], chosen: 'harf-0627' } : null)
  }
  return state
}
const store = (state = halfway()) => saveState(state, localStorage.getItem(KEY)).raw
const copies = () => Object.entries(localStorage.dump()).filter(([k]) => k.includes('bozuk'))

describe('ilerleme kaydı', () => {
  it('yazılan aynen okunur; ekranı açmak kayıt oluşturmaz', () => {
    expect(load()).toEqual({ status: 'ok', state: createState(day), raw: null })
    expect(localStorage.length).toBe(0)
    const state = halfway()
    store(state)
    expect(load()).toMatchObject({ status: 'ok', state })
  })

  it('okunamayan kaydın aslı saklanır, yeni kayıt ondan sonra başlar', () => {
    localStorage.setItem(KEY, '{"v":1,"items":{"har')
    expect(load()).toMatchObject({ status: 'repaired', state: createState(day) })
    expect(copies().map(([, v]) => v)).toEqual(['{"v":1,"items":{"har'])
    // İkinci açılış yeni kopya üretmez.
    expect(load().status).toBe('ok')
    expect(copies()).toHaveLength(1)
  })

  it('tek bozuk öge ötekileri götürmez', () => {
    const state = halfway()
    const ids = Object.keys(state.items)
    const data = JSON.parse(store(state))
    data.items[ids[0]].card.due = 'x'
    const broken = JSON.stringify(data)
    localStorage.setItem(KEY, broken)
    const result = load()
    expect(result.status).toBe('repaired')
    expect(Object.keys(result.state.items)).toEqual(ids.slice(1))
    expect(result.state.lesson).toEqual(state.lesson)
    expect(copies()[0][1]).toBe(broken)
  })

  it('kopyaya yer yoksa ya da kayıt yeni sürümdense hiçbir şeye dokunulmaz', () => {
    const broken = `{"v":1,${'x'.repeat(500)}`
    localStorage.setItem(KEY, broken)
    localStorage.quota = 700
    expect(load()).toMatchObject({ status: 'blocked', state: null })
    expect(localStorage.dump()).toEqual({ [KEY]: broken })
    localStorage.quota = Infinity
    localStorage.setItem(KEY, '{"v":2,"yeni":1}')
    expect(load()).toMatchObject({ status: 'newer', state: null })
    expect(localStorage.dump()).toEqual({ [KEY]: '{"v":2,"yeni":1}' })
  })

  it('başka sekmede değişen kaydın üstüne yazılmaz; dolu depolama bildirilir', () => {
    const raw = store()
    localStorage.setItem(KEY, raw.replace('"stage":1', '"stage":2'))
    expect(saveState(createState(day), raw)).toEqual({ error: 'changed' })
    expect(load().state.stage).toBe(2)
    const { raw: current } = load()
    localStorage.quota = 100
    expect(saveState(createState(day), current)).toEqual({ error: 'full' })
    expect(localStorage.getItem(KEY)).toBe(current)
  })
})

describe('hata bildirimi ve yedek', () => {
  const report = { item: 'harf-0644', step: 'soru', note: '  harf yanlış  ', content: '2026-12-28' }

  it('bildirim ögenin kimliğiyle saklanır; bozuk listenin aslı durur', () => {
    expect(addReport(report, now)).toBe(true)
    expect(getReports()).toEqual([{ ...report, note: 'harf yanlış', at: now.toISOString() }])
    localStorage.setItem('quran-app:learn-reports', '[{')
    expect(addReport(report, now)).toBe(true)
    expect(getReports()).toHaveLength(1)
    expect(copies()[0][1]).toBe('[{')
  })

  it('ilerleme ve bildirimler yedekten birebir geri gelir', async () => {
    store()
    addReport(report, now)
    const before = localStorage.dump()
    expect(isBackupDue(now)).toBe(true)
    const { text } = await createBackup(now)
    for (const key of Object.keys(before)) localStorage.removeItem(key)
    const backup = await parseBackup(text)
    expect(summarize(backup.data).learned).toBe(Object.keys(halfway().items).length)
    applyBackup(backup)
    expect(localStorage.dump()).toMatchObject(before)
    expect(load().state).toEqual(halfway())
  })
})
