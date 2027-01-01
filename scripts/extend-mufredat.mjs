// Yayımlanmış müfredatın kurallarına yeni örnek ekler; eski kimlik ve örnek sırası değişmez:
//
//   node scripts/extend-mufredat.mjs --aday                   aday adresleri .cache/aday.json'a yazar
//   node scripts/check-word-audio.mjs --aday=.cache/aday.json  adayların kâri kesimlerini denetler
//   node scripts/extend-mufredat.mjs                          güvenilir kesimi olanları müfredata ekler
//
// Ölçütler build-mufredat.mjs ile aynıdır: kelime yalnızca o derse kadar öğretilenle okunur, en az 3 kâride
// zamanı vardır. Ek olarak hecesi (ve sorulan kurallarda yanıtı) hesaplanabilmelidir.
// HEDEF'e ulaşılamayan kuralda bulunan kadarı eklenir; sayısı docs/MUFREDAT.md'ye yazılır.
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { ruleQuestion, spanOf } from '../src/lib/learn/rules.js'
import { analyze } from '../src/lib/learn/syllables.js'
import { RULES } from './lib/dersler.mjs'
import { json, readPack, readWords } from './lib/okuma-verisi.mjs'

const HEDEF = 40
const CONTRAST = { 'kural-el-semsi': 'kural-el-kameri', 'kural-durak-gec': 'kural-durak-dur' }
const CONTRAST_SIZE = 14
const MAX_SECONDS = 60
const UNSURE = ['kural-mukattaa', 'kural-durak-uc-nokta'] // hecesi hesaplanamayan, yanıtı sorulmayan kurallar
// Yanıtı seçenekle sorulan 3. basamak kuralları (2. basamağınkiler tek seçenek kalınca okumayla sorulur).
const ASKED = ['el-semsi', 'lafzatullah', 'zamir', 'med-kasr', 'vakf', 'durak-dur', 'durak-gec']
const dir = new URL('../.cache/', import.meta.url)
const listing = process.argv.includes('--aday')

const pack = readPack()
const words = await readWords(pack)
const byRef = new Map(words.map((w) => [w.ref, w]))
const data = json('src/data/mufredat.json')
const clips = listing ? null : JSON.parse(await readFile(new URL('kari-sonuc.json', dir), 'utf8')).rows
const isSafe = (key) => clips[key]?.some((r) => !r.doubts.length)

const count = new Map()
for (const { text } of words) count.set(text, (count.get(text) ?? 0) + 1)
const score = (w) =>
  (/[ثضطغزظ]/.test(w.text) ? 1 : 0) + Math.log2(count.get(w.text)) + (w.surah === 1 || w.surah >= 105 ? 4 : w.surah >= 78 ? 1 : 0)
  - [...w.text].length / 5 - w.seconds / 20
const family = (w) => w.text.replace(/\P{L}/gu, '').replace(/^[وف]?(ال)?/, '')
const matches = (w, f) => (f instanceof RegExp ? f.test(w.text) : w.needs.has(f) || w.text.includes(f))

const spanKey = (item, ref) => spanOf(item, ref, pack)
const rules = data.items.filter((it) => it.type === 'kural')
// Aynı kelime iki kez sorulmaz; komşusuyla okunan kelimede ölçüt bölümün tamamıdır.
const used = new Set()
for (const it of data.items) for (const ref of it.examples ?? (it.ref ? [it.ref] : [])) used.add(spanKey(it, ref).text)

const known = new Map()
const taught = new Set(['ustun', 'esre', 'otre'])
for (const it of data.items) {
  if (it.type === 'harf') taught.add(`harf-${it.text}`)
  for (const t of RULES.find((r) => `kural-${r.id}` === it.id)?.teaches ?? []) taught.add(t)
  if (it.type === 'kural') known.set(it.id, new Set(taught))
}

function pool(item, rule, focus) {
  const skills = known.get(item.id)
  const fits = (w) => w && [...w.needs].every((x) => skills.has(x))
  return words.filter((w) => {
    if (w.clips < 3 || w.seconds > MAX_SECONDS || !fits(w)) return false
    if (!rule.teaches.some((f) => matches(w, f)) || !focus.some((f) => matches(w, f))) return false
    const span = spanKey(item, w.ref)
    if (!span || used.has(span.text)) return false
    const neighbours = Array.from({ length: span.to - span.from + 1 }, (_, i) => byRef.get(w.ref.replace(/\d+$/, span.from + i))).filter((x) => x !== w)
    // Önceki kelime de bilinenlerle okunmalı; tenvinden sonraki ve üç noktanın yanındaki kelime yalnızca bağlantıyı gösterir.
    if (span.from < span.to && span.to === Number(w.ref.split(':')[2]) && !neighbours.every(fits)) return false
    if (neighbours.some((x) => x.clips < 3)) return false
    if (UNSURE.includes(item.id)) return true
    return analyze(span.text) && (!ASKED.includes(item.id.slice(6)) || ruleQuestion(item, w.text, span))
  }).sort((a, b) => score(b) - score(a) || a.ref.localeCompare(b.ref, 'en', { numeric: true }))
}

function pick(list, n, item, focus) {
  const out = []
  const families = new Set()
  const turns = new Map(focus.map((f) => [f, 0]))
  let left = list
  while (out.length < n) {
    left = left.filter((w) => !used.has(spanKey(item, w.ref).text))
    if (!left.length) break
    const fresh = left.filter((w) => !families.has(family(w)))
    const free = fresh.length ? fresh : left
    const f = [...turns].sort((a, b) => a[1] - b[1]).map(([x]) => x).find((x) => free.some((w) => matches(w, x)))
    const w = free.find((x) => matches(x, f))
    for (const x of turns.keys()) if (matches(w, x)) turns.set(x, turns.get(x) + 1)
    used.add(spanKey(item, w.ref).text)
    families.add(family(w))
    out.push(w.ref)
  }
  return out
}

const file = new URL('aday.json', dir)
const plan = new URL('aday-kural.json', dir)
if (listing) {
  const focusOf = (rule) => rule.focus ?? (rule.marks.length > 1 ? rule.marks.map((m) => String.fromCodePoint(parseInt(m, 16))) : rule.teaches)
  const jobs = rules.flatMap((item) => {
    const rule = RULES.find((r) => `kural-${r.id}` === item.id)
    const other = CONTRAST[item.id]
    return [
      { item, rule, field: 'examples', need: HEDEF - item.examples.length },
      ...(other ? [{ item, rule: RULES.find((r) => `kural-${r.id}` === other), field: 'contrast', need: CONTRAST_SIZE - (item.contrast?.length ?? 0) }] : []),
    ]
  }).map((job) => ({ ...job, focus: focusOf(job.rule) }))
  // Seyrek kurallar önce seçer; yoksa kelimelerini bol örnekli kurallar alırdı.
  const sized = jobs.map((job) => ({ ...job, size: pool(job.item, job.rule, job.focus).length })).sort((a, b) => a.size - b.size)
  const out = {}
  for (const { item, rule, field, need, focus, size } of sized) {
    if (need <= 0) continue
    // Ses denetiminde elenecekler için pay bırakılır.
    const refs = pick(pool(item, rule, focus), Math.ceil(need * 1.7) + 3, item, focus)
    ;(out[item.id] ??= {})[field] = refs
    console.log(item.id, field, `uygun ${size}, gereken ${need}, aday ${refs.length}`)
  }
  await writeFile(plan, JSON.stringify(out))
  const own = (item) => [...item.examples ?? [], ...item.contrast ?? [], ...(item.ref ? [item.ref] : [])]
  const keys = data.items.flatMap((it) => [...(it.stage === 3 ? own(it) : []), ...Object.values(out[it.id] ?? {}).flat()].map((ref) => spanKey(it, ref).clip))
  await writeFile(file, JSON.stringify([...new Set(keys)]))
  console.log(`Denetlenecek bölüm: ${new Set(keys).size}`)
} else {
  if (!existsSync(plan)) throw new Error('Önce --aday ile çalıştır.')
  const out = JSON.parse(await readFile(plan, 'utf8'))
  for (const item of rules) {
    for (const [field, refs] of Object.entries(out[item.id] ?? {})) {
      const target = field === 'contrast' ? CONTRAST_SIZE : HEDEF
      const list = item[field] ?? []
      const good = refs.filter((ref) => !list.includes(ref) && isSafe(spanKey(item, ref).clip))
      item[field] = [...list, ...good.slice(0, Math.max(0, target - list.length))]
      console.log(item.id, field, `${list.length} → ${item[field].length}; ses denetiminde elenen ${refs.length - good.length}`)
    }
  }
  // Dosyanın satır düzeni build-mufredat.mjs ile aynıdır: her öge bir satır.
  const list = (rows) => `[\n${rows.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`
  const body = Object.entries(data).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) ? list(v) : JSON.stringify(v)}`).join(',\n')
  await writeFile(new URL('../src/data/mufredat.json', import.meta.url), `{\n${body}\n}\n`)
}
