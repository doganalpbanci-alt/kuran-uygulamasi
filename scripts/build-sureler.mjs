// Sure okuma ekranının verisini üretir: src/data/ilk-sureler.json
//
//   node scripts/build-sureler.mjs [paket.json]
//
// Her kelimenin dersleri ve tecvid yerleri yalnızca sıra numarasıyla yazılır; metin girmez. Yerler
// docs/ILK-11-SURE-TECVID.md ile aynı hesaptandır. Onaylı metin paketi gelince yeniden üretilir: dosyadaki paket
// özeti onaylı paketinkiyle aynı değilse test düşer. Önce: list-tecvid.mjs; sonra: check-word-audio.mjs --yaz.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { RULES, source } from './lib/dersler.mjs'
import { json, readPack } from './lib/okuma-verisi.mjs'
import { needs } from './lib/okuma.mjs'
import { readCorpus, sha256 } from './lib/sources.mjs'
import { KINDS, SURAHS, findPlaces } from './lib/tecvid.mjs'

const dir = new URL('../.cache/paket/', import.meta.url)
const file = process.argv[2] ?? new URL(readdirSync(dir).find((f) => f.endsWith('.json')), dir)
const pack = readPack(process.argv[2])
const corpus = await readCorpus()
const { lessons, items } = json('src/data/mufredat.json')

const lessonOf = new Map(['ustun', 'esre', 'otre'].map((k) => [k, 'ders-harf-1']))
for (const it of items.filter((x) => x.type === 'harf')) lessonOf.set(`harf-${it.text}`, lessons.find((l) => l.parts.includes(it.part)).id)
for (const r of RULES) for (const t of r.teaches) lessonOf.set(t, `ders-${r.id}`)
const order = new Map(lessons.map((l, i) => [l.id, i]))

/** Kelimeyi okumak için gereken bilgilerin dersleri, ders sırasıyla. */
function lessonsOf(s, v, w) {
  const text = pack.verses[`${s}:${v}`][w - 1]
  const skills = [...needs(pack, corpus, s, v, w)].filter((x) => x !== 'harf- ') // 109:1:2'nin içindeki boşluk
  const unknown = skills.filter((x) => !lessonOf.has(x) && !x.startsWith('!'))
  if (unknown.length) throw new Error(`${s}:${v}:${w}: dersi olmayan bilgi: ${unknown.join(', ')}`)
  const ids = new Set(skills.filter((x) => lessonOf.has(x)).map((x) => lessonOf.get(x)))
  if (skills.includes('!lil')) ids.delete('ders-el-kameri') // 107:4:2: elifsiz yazılan takıyı kaynak anlatmaz.
  if (text.includes('\u08d1')) ids.delete('ders-med-elif') // 109:4:2: altında kasr olan elif uzatmaz.
  if (text.includes('ر')) ids.add('ders-ra') // Harekeli ranın okunuşu da bu derstedir.
  return [...ids].sort((a, b) => order.get(a) - order.get(b))
}

const { places } = findPlaces(pack, corpus)
const kinds = KINDS.map(([k]) => k)
const verses = {}
for (const s of SURAHS) {
  for (let v = 1; pack.verses[`${s}:${v}`]; v++) {
    const key = `${s}:${v}`
    verses[key] = {
      letters: pack.verses[key].map((u) => [...u].filter((c) => !/[\p{M} ]/u.test(c)).length),
      places: places.filter((p) => p.verse === key).map((p) => [kinds.indexOf(p.kind), ...p.from, ...p.to]),
      lessons: pack.verses[key].map((_, i) => lessonsOf(s, v, i + 1)),
    }
  }
}
const head = {
  format: 1,
  note: 'scripts/build-sureler.mjs üretir. letters: kelimelerin harf sayısı; places: [tür, kelime, harf, kelime, harf] (kelime 1\'den, harf 0\'dan); lessons: kelimelerin dersleri.',
  pack: { version: pack.version, sha256: sha256(readFileSync(file)) },
  // KINDS'taki sayfaların aralığı.
  source: `${source('te27').title}, s. ${Math.min(...KINDS.map((k) => k[1]))}-${Math.max(...KINDS.map((k) => k[1]))}`,
  kinds,
}
writeFileSync(new URL('../src/data/ilk-sureler.json', import.meta.url),
  `${JSON.stringify(head).slice(0, -1)},\n"verses": {\n${Object.entries(verses).map(([k, x]) => `  ${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(',\n')}\n}}\n`)
const words = Object.values(verses).flatMap((x) => x.lessons)
console.log(`Ayet ${Object.keys(verses).length} · kelime ${words.length} · derssiz kelime ${words.filter((l) => !l.length).length} · tecvid yeri ${places.length}`)
