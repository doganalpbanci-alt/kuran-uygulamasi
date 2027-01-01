// Müfredatı gerçek metin paketiyle denetler:
//
//   node scripts/check-mufredat.mjs [paket.json] [--liste]
//
// Paket verilmezse .cache/paket'teki kullanılır. Onaylı paket üretilince yeniden
// çalıştırılır. --liste örnek kelimeleri de yazar; çıktısı depoya konmaz.
import { parseArgs } from 'node:util'
import { openContent, validateContent } from '../src/lib/learn/content.js'
import { RULES } from './lib/dersler.mjs'
import { json, readPack, readWords } from './lib/okuma-verisi.mjs'

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { liste: { type: 'boolean' } } })
const data = json('src/data/mufredat.json')
const pack = readPack(positionals[0])
const words = new Map((await readWords(pack)).map((w) => [w.ref, w]))
const problems = validateContent(data)
const check = (ok, text) => { if (!ok) problems.push(text) }

const open = openContent(data, pack)
check(!open.rejected.length, `metin kapısı gizledi: ${open.rejected.join(', ')}`)

// Her örnek, yalnızca o ana kadar öğretilen bilgiyle okunuyor mu?
const teaches = new Map(RULES.map((r) => [`kural-${r.id}`, r.teaches]))
const known = new Set(['ustun', 'esre', 'otre'])
const audio = new Map()
const refs = []
for (const item of data.items) {
  if (item.type === 'harf') known.add(`harf-${item.text}`)
  for (const x of teaches.get(item.id) ?? []) known.add(x)
  for (const ref of item.examples ?? (item.ref ? [item.ref] : [])) {
    const w = words.get(ref)
    refs.push(ref)
    if (!w) { problems.push(`${item.id}: ${ref} pakette yok`); continue }
    const extra = [...w.needs].filter((x) => !known.has(x))
    check(!extra.length, `${item.id}: ${ref} öğretilmemiş bilgi istiyor: ${extra.join(', ')}`)
    const lesson = item.type === 'kural' ? item.id : item.needs[0]
    if (teaches.has(lesson)) check(teaches.get(lesson).some((x) => w.needs.has(x)), `${item.id}: ${ref} dersin kuralını içermiyor`)
    // U+0671, 06DF-06E2, 06E4-06E8: yalnızca Medine yazımında görülen işaretler
    check(!/[\u0671\u06df-\u06e2\u06e4-\u06e8]/.test(w.text), `${ref}: Medine yazımı işareti`)
    check(w.clips >= 3, `${ref}: kelime zamanı yalnızca ${w.clips} kâride var`)
    check(w.seconds <= 60, `${ref}: ayet ${w.seconds} sn`)
    for (const c of new Set(w.text)) audio.set(c, [...(audio.get(c) ?? []), ref])
  }
}
check(new Set(refs).size === refs.length, 'yinelenen adres var')

const chars = new Map()
for (const { text } of words.values()) for (const c of text) chars.set(c, (chars.get(c) ?? 0) + 1)
const ids = new Set([...data.lessons, ...data.items, ...data.rare].map((x) => x.id).concat('teknik'))
const hex = (c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')
const loose = [...chars.keys()].filter((c) => !ids.has(data.signs[hex(c)]))
check(!loose.length, `derse bağlı olmayan işaret: ${loose.map(hex).join(', ')}`)

const letters = data.items.filter((it) => it.type === 'harf').map((it) => it.text)
const few = letters.filter((c) => (audio.get(c) ?? []).length < 5)
console.log(`Ders: ${data.lessons.length} · öge: ${data.items.length} · örnek ve okuma adresi: ${refs.length}`)
console.log(`Harf: ${letters.length} · metindeki farklı karakter: ${chars.size} · derse bağlı olmayan: ${loose.length}`)
console.log(`Kaydı bulunan müfredat kelimesi (harf başına): ${letters.map((c) => `${c} ${audio.get(c)?.length ?? 0}`).join(' · ')}`)
console.log(`5'ten az kaydı olan harf: ${few.length ? few.join(' ') : 'yok'}`)
if (opt.liste) for (const it of data.items) for (const r of it.examples ?? (it.ref ? [it.ref] : [])) console.log(it.id, r, words.get(r)?.text)
console.log(`Sorun: ${problems.length}`)
for (const p of problems) console.error(`  ${p}`)
process.exit(problems.length ? 1 : 0)
