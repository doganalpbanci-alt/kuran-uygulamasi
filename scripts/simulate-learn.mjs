// Öğrenme motorunu sanal bir öğrenciyle yürütür: birikim yeni konuyu ne kadar durduruyor?
//
//   node scripts/simulate-learn.mjs [--gun=4] [--dogru=0.9] [--deneme=16] [--sure=730] [--karsilastir]
//
// Kelimeler uydurmadır, ekran açılmaz. Yanıtlar tohumlu rastgeledir; sonuç yinelenebilir.
// --karsilastir: settings.js değişmeden, olası ayarların etkisini de ölçer.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { openContent } from '../src/lib/learn/content.js'
import { isHalted, isMeasureDay } from '../src/lib/learn/lesson.js'
import { createState, finishStep, startLesson } from '../src/lib/learn/progress.js'
import { dayOf } from '../src/lib/learn/schedule.js'
import { SETTINGS } from '../src/lib/learn/settings.js'
import { isReady } from '../src/lib/learn/thresholds.js'
import { unseenWords } from '../src/lib/learn/rules.js'
import { PACK, content, evening } from '../tests/e2e/learn-fixture.js'

const arg = (name, fallback) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback)
const DAYS = arg('sure', 730)
const PER_WEEK = { 7: [0, 1, 2, 3, 4, 5, 6], 6: [0, 1, 2, 3, 4, 5], 5: [0, 1, 2, 4, 5], 4: [0, 1, 3, 5], 3: [0, 2, 4] }[arg('gun', 4)]
const RIGHT = arg('dogru', 0.9)
const VARIANTS = {
  'bugünkü ayar': {},
  'birikim eşiği 2 ders': { backlogLessons: 2 },
  'birikim eşiği 4 ders': { backlogLessons: 4 },
  'kural tekrarında 3 soru (bugün 5)': { ruleWordsPerReview: 3 },
  'kural tekrarında 3 soru, eşik 4 ders': { ruleWordsPerReview: 3, backlogLessons: 4 },
  'kural sorusu 20 sn sayılırsa': { kuralSeconds: 20 },
  'kural sorusu 20 sn, eşik 4 ders': { kuralSeconds: 20, backlogLessons: 4 },
}

const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function run(open, seed) {
  const next = random(seed)
  let state = createState(dayOf(evening(0)))
  const out = { lessons: 0, halted: 0, measured: 0, stage2: null, stage3: null, done: null, doneLessons: null, reused: 0, again: 0, asked: 0 }
  const used = new Set()
  for (let d = 0; d < DAYS && out.done === null; d++) {
    if (!PER_WEEK.includes(d % 7)) continue
    const now = evening(d)
    const day = dayOf(now)
    out.lessons++
    if (isHalted(open, state, day)) out.halted++
    else if (isMeasureDay(state, day)) out.measured++
    state = startLesson(open, state, now, 'gunluk')
    while (state.lesson) {
      const step = state.lesson.steps[state.lesson.at]
      const item = open.get(step.i)
      // Kural öğrenilmeden kelimeleri bitti: sorular baştan alınır.
      if (step.k === 'soru' && item.type === 'kural' && !isReady(state.items[item.id])) {
        out.asked++
        if (!unseenWords(item, state.items[item.id])) { used.add(item.id); out.again++ }
      }
      state = finishStep(open, state, now, step.k === 'soru' ? { rating: next() < RIGHT ? 3 : 1, ms: 2500 } : null)
    }
    if (out.stage2 === null && state.stage === 2) out.stage2 = d + 1
    if (out.stage3 === null && state.stage === 3) out.stage3 = d + 1
    if (open.items.every((it) => isReady(state.items[it.id]))) { out.done = d + 1; out.doneLessons = out.lessons }
  }
  out.reused = used.size
  return out
}

if (isMainThread) {
  const names = process.argv.includes('--karsilastir') ? Object.keys(VARIANTS) : ['bugünkü ayar']
  const jobs = names.flatMap((name) => Array.from({ length: arg('deneme', 16) }, (_, i) => ({ name, seed: i + 1 })))
  const size = availableParallelism()
  const results = (await Promise.all(Array.from({ length: size }, (_, w) => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % size === w), argv: process.argv.slice(2) })
    worker.once('message', done)
    worker.once('error', fail)
  })))).flat()
  const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
  const range = (list) => (list.length ? `${mid(list)} (${Math.min(...list)}-${Math.max(...list)})` : '-')
  console.log(`Haftada ${PER_WEEK.length} gün, %${RIGHT * 100} doğru, en çok ${DAYS} gün. Ortanca (en az-en çok).`)
  for (const name of names) {
    const mine = results.filter((r) => r.name === name)
    console.log(`${name}:`)
    console.log(`  bitiren ${mine.filter((r) => r.done).length}/${mine.length}; takvim günü ${range(mine.filter((r) => r.done).map((r) => r.done))}; 2. basamak ${range(mine.filter((r) => r.stage2).map((r) => r.stage2))}. gün; 3. basamak ${range(mine.filter((r) => r.stage3).map((r) => r.stage3))}. gün`)
    console.log(`  birikim yeni konuyu durduran ders ${range(mine.map((r) => r.halted))}, toplam dersin %${range(mine.map((r) => Math.round((100 * r.halted) / r.lessons)))}`)
    console.log(`  öğrenilmeden kelimesi biten kural ${range(mine.map((r) => r.reused))}; öğrenilene kadar sorulan kural kelimesi ${range(mine.map((r) => r.asked))}, daha önce sorulmuş olan ${range(mine.map((r) => r.again))}`)
  }
} else {
  const open = openContent(content, JSON.parse(PACK))
  const base = structuredClone(SETTINGS)
  parentPort.postMessage(workerData.map(({ name, seed }) => {
    const { kuralSeconds = base.seconds.kural, ...change } = VARIANTS[name]
    Object.assign(SETTINGS, { backlogLessons: base.backlogLessons, ruleWordsPerReview: base.ruleWordsPerReview }, change)
    SETTINGS.seconds.kural = kuralSeconds // Motor bu nesneyi yüklenirken alır; yerinde değişmeli.
    return { name, ...run(open, seed) }
  }))
  process.exit()
}
