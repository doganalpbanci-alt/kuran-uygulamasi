// İlk surelerin anlam listesini denetler (src/data/anlam.json).
//
//   node scripts/check-meanings.mjs
//
// Kurallar: docs/ANLAM-VERISI.md. Kaynak sitelerine bağlanmaz; alıntıların kaynakta gerçekten
// geçtiğini değil, kaydın kendi içinde ve depodaki meallerle tutarlı olduğunu gösterir.
import { readFileSync } from 'node:fs'
import { checkMeanings, summarize } from './lib/anlam.mjs'

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))
const surahs = new Map()
const mealText = (verse, id) => {
  const [s, a] = verse.split(':').map(Number)
  if (!surahs.has(s)) surahs.set(s, read(`public/data/surah-${s}.json`))
  return surahs.get(s).verses.find((v) => v.verse_number === a)?.translations[id]
}

const data = read('src/data/anlam.json')
const errors = checkMeanings(data, read('src/data/kelime.json'), mealText)
for (const e of errors) console.error(`HATA ${e}`)
const c = summarize(data)
console.log(
  `${c.madde} madde: ${c.uygun} uygun, ${c.kismen} kısmen uygun, ${c.gizli} gizli. ` +
    `${c.uygunYer} yerde karşılık var. ${errors.length} hata.`,
)
process.exitCode = errors.length ? 1 : 0
