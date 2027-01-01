import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { openCurriculum } from '../../src/lib/learn/curriculum.js'
import { openContent } from '../../src/lib/learn/content.js'
import { createState, finishStep, startLesson } from '../../src/lib/learn/progress.js'

export const KEY = 'quran-app:learn'
export const content = openCurriculum(
  JSON.parse(readFileSync(new URL('../../src/data/mufredat.json', import.meta.url), 'utf8')),
)
/** 28.12.2026'da yayımlanan ilk içerik: eski kayıtlar bununla üretilir. */
export const published = JSON.parse(
  readFileSync(new URL('../data/ogren-2026-12-28.json', import.meta.url), 'utf8'),
)
const byId = new Map(content.items.map((it) => [it.id, it]))

/**
 * Uydurma metin paketi: örnek kelimelerin yerinde, ön koşul
 * hecelerinin ters dizilmesiyle kurulmuş harf dizileri; ayetin öbür kelimeleri anlamsız dolgu.
 */
export const PACK = (() => {
  const verses = {}
  for (const it of content.items.filter((x) => x.type === 'kelime')) {
    const [s, v, w] = it.ref.split(':').map(Number)
    verses[`${s}:${v}`] = Array.from({ length: w + 1 }, (_, i) =>
      i === w - 1 ? `${[...it.needs].reverse().map((id) => byId.get(id).text).join('')} ` : 'بَدَ ',
    )
  }
  return JSON.stringify({
    type: 'quran-app-package', kind: 'metin', format: 1, version: '2026-01-02', source: 'uydurma', verses,
  })
})()

export const manifestFor = (text) => ({
  metin: { version: '2026-01-02', sha256: createHash('sha256').update(text).digest('hex') },
})

/** Yerel saatle, `d` gün sonra akşam. Testin saat dilimi yapılandırmada sabittir. */
export const evening = (d) => new Date(Date.UTC(2026, 0, 5 + d, 17))

/**
 * Motorla `days` günlük düzenli kullanım üretir; ekran testi oradan başlar.
 * `atReading`: ardından gelen günün dersi de ilk okuma adımına kadar yapılmıştır.
 */
export function recordAfter(days, pack = PACK, atReading = false, source = content) {
  const open = openContent(source, pack && JSON.parse(pack))
  let state = createState(20458) // 5 Ocak 2026
  for (let d = 0; d < days + (atReading ? 1 : 0); d++) {
    const now = evening(d)
    state = startLesson(open, state, now, 'gunluk')
    while (state.lesson && !(d === days && state.lesson.steps[state.lesson.at].b === 'okuma')) {
      const question = state.lesson.steps[state.lesson.at].k === 'soru'
      state = finishStep(open, state, now, question ? { rating: 3, ms: 1500 } : null)
    }
  }
  return JSON.stringify({ v: 1, ...state })
}

export const lessonOf = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.lesson ?? null, KEY)

/** Ekrandaki adımı yapar. `right` yanlışsa ilk yanlış seçeneğe ya da "Okuyamadım"a dokunur. */
export async function doStep(page, right = true) {
  const { steps, at } = await lessonOf(page)
  const step = steps[at]
  const type = byId.get(step.i)?.type
  if (step.k === 'soru' && type === 'kelime') {
    await page.getByRole('button', { name: right ? 'Okudum' : 'Okuyamadım' }).click()
  } else {
    if (step.k === 'soru') {
      const option = right
        ? page.locator(`[data-option="${step.i}"]`)
        : page.locator(`[data-option]:not([data-option="${step.i}"])`).first()
      await option.click()
    }
    await page.getByRole('button', { name: 'Devam', exact: true }).click()
  }
  return step
}
