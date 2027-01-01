// Okuma müfredatının verisini üretir: src/data/mufredat.json
//
//   node scripts/build-mufredat.mjs [paket.json]
//
// Dersler scripts/lib/dersler.mjs'te yazılıdır; burada yalnızca örnek adresleri
// seçilir. Ögeler uygulamada yayımlandıktan sonra kimlikler değişmez: o günden
// sonra bu betik yeniden çalıştırılmaz, veri elle düzeltilir.
import { readFile, writeFile } from 'node:fs/promises'
import { GROUP_NOTES, GROUPS, HAREKE, LETTERS, RARE, RULES, SHAPES, SOUNDS, source, TECHNICAL, TRAITS } from './lib/dersler.mjs'
import { json, readPack, readWords } from './lib/okuma-verisi.mjs'

const EXAMPLES = 20
const READING = { group: 8, rule: 6 }
const MIN_CLIPS = 3
const MAX_SECONDS = 60 // ayet dersin sonunda bütün dinlenir

const published = json('tests/data/ogren-2026-12-28.json')
const pack = readPack(process.argv[2])
const words = await readWords(pack)
const byRef = new Map(words.map((w) => [w.ref, w]))
const count = new Map()
for (const { text } of words) count.set(text, (count.get(text) ?? 0) + 1)

const hex = (c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')
const items = []
const lessons = []
const used = new Set()
const known = new Set()

/** Sık, kısa ve ilk 11 surede geçen kelimeyi öne alır; az geçen harflere pay verir. */
const score = (w) =>
  (w.text.includes('ظ') ? 1.7 : /[ثضطغز]/.test(w.text) ? 1 : 0) + Math.log2(count.get(w.text)) + (w.surah === 1 || w.surah >= 105 ? 4 : w.surah >= 78 ? 1 : 0)
  - [...w.text].length / 5 - (w.text.startsWith('ا') && w.needs.has('vasil') && !/^ا\p{M}/u.test(w.text) ? 6 : 0)

const matches = (w, f) => (f instanceof RegExp ? f.test(w.text) : w.needs.has(f) || w.text.includes(f))
/** Başına bağlaç ya da takı gelen kelime aynı kelimenin türevidir; derste biri yeter. */
const family = (w) => w.text.replace(/\P{L}/gu, '').replace(/^[وف]?(ال)?/, '')

/** Yalnızca bilinenlerle okunan, bu dersi çalıştıran kelimeler; `focus` durumları sırayla kullanılır. */
function pool(focus, skills = focus) {
  return words
    .filter((w) => w.clips >= MIN_CLIPS && w.seconds <= MAX_SECONDS && !used.has(w.text))
    .filter((w) => [...w.needs].every((x) => known.has(x)) && skills.some((f) => matches(w, f)) && focus.some((f) => matches(w, f)))
    .sort((a, b) => score(b) - score(a) || a.ref.localeCompare(b.ref, 'en', { numeric: true }))
}
function pick(n, focus, skills) {
  const all = pool(focus, skills)
  const out = []
  const families = new Set()
  const turns = new Map(focus.map((f) => [f, 0]))
  while (out.length < n) {
    const left = all.filter((w) => !used.has(w.text))
    if (!left.length) break
    const fresh = left.filter((w) => !families.has(family(w)))
    const free = fresh.length ? fresh : left
    const f = [...turns].sort((a, b) => a[1] - b[1]).map(([x]) => x).find((x) => free.some((w) => matches(w, x)))
    const w = free.find((x) => matches(x, f))
    for (const x of turns.keys()) if (matches(w, x)) turns.set(x, turns.get(x) + 1)
    used.add(w.text)
    families.add(family(w))
    out.push(w)
  }
  return out
}

const wordId = (ref) => `kelime-${ref.replaceAll(':', '-')}`
const word = (ref, stage, part, needs) => ({ id: wordId(ref), type: 'kelime', stage, part, ref, needs, source: ['paket', 'adres'] })
const sources = new Set()
const cite = (keys) => { keys.forEach((k) => sources.add(k)); return keys }

// 1. basamak: harf grupları
const LETTER_SOURCE = ['hz31', 'hz34', 'te9']
HAREKE.forEach(([, name]) => known.add(name))
GROUPS.forEach((group, g) => {
  const n = g + 1
  const before = items.length
  const old = (id) => published.items.find((it) => it.id === id)
  const mixes = (c, suffix = '') => {
    const type = suffix ? 'hece' : 'harf'
    const sets = suffix ? SOUNDS : [...SHAPES, ...SOUNDS]
    const list = [...new Set(sets.filter((s) => s.includes(c)).flatMap((s) => [...s]))].filter((x) => x !== c)
    return list.length ? { mixes: list.map((x) => `${type}-${hex(x)}${suffix}`) } : {}
  }
  for (const [i, c] of [...group].entries()) {
    const needs = g ? [`harf-${hex(GROUPS[g - 1][i])}`] : []
    items.push({ id: `harf-${hex(c)}`, type: 'harf', stage: 1, part: `g${n}-harf`, text: c, needs, ...mixes(c), source: cite(LETTER_SOURCE) })
  }
  const syllable = (c, mark, part, src) =>
    items.push({ id: `hece-${hex(c)}-${mark}`, type: 'hece', stage: 1, part, text: c + String.fromCodePoint(parseInt(mark, 16)),
      needs: [`harf-${hex(c)}`], ...mixes(c, `-${mark}`), source: cite(src) })
  for (const [mark, , , , src] of HAREKE) {
    // İlk grubun parçaları yayımlandı; elifin heceleri ayrı parçadır.
    for (const c of group) if (c !== 'ا') syllable(c, mark, `g${n}-hece-${mark}`, src)
  }
  if (g === 0) for (const [mark, , , , src] of HAREKE) syllable('ا', mark, 'g1-hece-elif', [...src, 'm5125'])

  for (const c of group) known.add(`harf-${c}`)
  const syllables = (ref) => [...new Set([...byRef.get(ref).text.matchAll(/(\p{L})(\p{M})/gu)].map(([, c, m]) => `hece-${hex(c)}-${hex(m)}`))]
  const fixed = g ? [] : published.items.filter((it) => it.type === 'kelime').map((it) => it.ref)
  for (const ref of fixed) used.add(byRef.get(ref).text)
  const refs = [...fixed, ...pick(READING.group - fixed.length, [...group].map((c) => `harf-${c}`)).map((w) => w.ref)]
  for (const ref of refs) items.push(word(ref, 1, `g${n}-kelime`, old(wordId(ref))?.needs ?? syllables(ref)))
  lessons.push({
    id: `ders-harf-${n}`, stage: 1, title: `${n}. harf grubu: ${[...group].join(' ')}`,
    parts: [...new Set(items.slice(before).map((it) => it.part))],
    body: g ? 'Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları.' + (GROUP_NOTES[n] ? ` ${GROUP_NOTES[n].body}` : '')
      : 'İlk dört harf ve üç hareke. ' + HAREKE.map(([, , t, b]) => `${t}: ${b}`).join(' '),
    ask: 'Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku.',
    source: cite([...LETTER_SOURCE, ...(g ? [] : HAREKE.flatMap((h) => h[4])), ...(GROUP_NOTES[n]?.source ?? [])]),
  })
})

// 2. ve 3. basamak: kurallar. Her kural bir öncekine dayanır.
let previous = [...GROUPS.at(-1)].flatMap((c) => HAREKE.map(([m]) => `hece-${hex(c)}-${m}`))
for (const r of RULES) {
  r.teaches.forEach((t) => known.add(t))
  const id = `kural-${r.id}`
  const focus = r.focus ?? (r.marks.length > 1 ? r.marks.map((m) => String.fromCodePoint(parseInt(m, 16))) : r.teaches)
  // Az sayıda farklı kelime varsa okuma alıştırmasına da pay kalsın.
  const size = new Set(pool(focus, r.teaches).map((w) => w.text)).size
  const chosen = pick(Math.min(EXAMPLES, Math.max(10, size - 4)), focus, r.teaches)
  items.push({ id, type: 'kural', stage: r.stage, part: id, title: r.title, body: r.body, examples: chosen.map((w) => w.ref),
    ...(r.marks.length ? { marks: r.marks } : {}), needs: previous, source: cite(r.source) })
  for (const w of pick(READING.rule, focus, r.teaches)) items.push(word(w.ref, r.stage, `kelime-${r.id}`, [id]))
  lessons.push({ id: `ders-${r.id}`, stage: r.stage, title: r.title,
    parts: [id, ...(items.at(-1).type === 'kelime' ? [`kelime-${r.id}`] : [])], ask: r.ask, source: r.source, ...(r.hoca ? { hoca: true } : {}) })
  previous = [id]
}

// İşaretlerin bağlandığı yer
const signs = {}
for (const c of Object.keys(TECHNICAL)) signs[c] = 'teknik'
for (const c of GROUPS.join('')) signs[hex(c)] = `harf-${hex(c)}`
for (const [m] of HAREKE) signs[m] = 'ders-harf-1'
for (const r of RULES) for (const m of r.marks) signs[m] = `ders-${r.id}`
const rare = RARE.map((r) => ({ ...r, source: cite(r.source), examples: words.filter((w) => r.marks.some((m) => w.text.includes(String.fromCodePoint(parseInt(m, 16))))).slice(0, 10).map((w) => w.ref) }))
for (const r of rare) for (const m of r.marks) signs[m] = r.id

const letters = GROUPS.join('').split('').map((c) => ({ id: `harf-${hex(c)}`, mahrec: LETTERS[c],
  ozellik: Object.entries(TRAITS).filter(([, set]) => set.includes(c)).map(([t]) => t), source: cite(['hz34', 'hz35', 'te7']) }))

const fixedSources = Object.fromEntries(['paket', 'adres'].map((k) => [k, published.sources[k]]))
fixedSources.adres = { title: 'Kelime adresi', where: 'scripts/build-mufredat.mjs yerel metin paketinden seçti; kelime sırası src/data/kelime.json ile aynıdır.' }
const data = {
  format: 1, version: pack.version, trial: true,
  sources: { ...Object.fromEntries([...sources].sort().map((k) => [k, source(k)])), ...fixedSources },
  signs: Object.fromEntries(Object.entries(signs).sort()),
  letters, rare, lessons, items,
}
const list = (rows) => `[\n${rows.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`
const body = Object.entries(data).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) ? list(v) : JSON.stringify(v)}`).join(',\n')
await writeFile(new URL('../src/data/mufredat.json', import.meta.url), `{\n${body}\n}\n`)

// docs/MUFREDAT.md içindeki tablolar
const SHORT = { hz: 'MEB Hazırlık', eb: 'MEB Elif Ba', m5: 'MEB 5', te: 'Tecvidli', ko: 'Öğreniyorum' }
const where = (keys) => Object.entries(Object.groupBy(keys, (k) => k.slice(0, 2)))
  .map(([b, ks]) => `${SHORT[b]} ${[...new Set(ks.map((k) => k.slice(2)))].join(', ')}`).join('; ')
const part = (name) => items.filter((it) => it.part === name)
const row = (cells) => `| ${cells.join(' | ')} |`
const lessonRows = lessons.map((l, i) => {
  const first = part(l.parts[0])[0]
  const reading = l.parts.flatMap(part).filter((it) => it.type === 'kelime').map((it) => it.ref)
  const shown = first.type === 'kural' ? `${first.examples.length} örnek (${first.examples.slice(0, 4).join(', ')}…) + ${reading.length} okuma` : `${reading.length} okuma (${reading.join(', ')})`
  return row([i + 1, l.stage, `**${l.title}**${l.hoca ? ' ⚑' : ''}`, l.body ?? first.body, l.ask, shown, where(l.source)])
})
const TABLES = {
  dersler: [row(['No', 'Bas.', 'Ders', 'Yeni bilgi', 'Ölçme sorusu', 'Kelimeler', 'Kaynak, sayfa']), '|---|---|---|---|---|---|---|', ...lessonRows],
  harfler: [row(['Grup', 'Harf', 'Çıkış yeri', 'Özellik']), '|---|---|---|---|',
    ...GROUPS.flatMap((g, i) => [...g].map((c) => { const l = letters.find((x) => x.id === `harf-${hex(c)}`); return row([i + 1, c, l.mahrec, l.ozellik.join(', ') || '—']) }))],
  nadir: [row(['İşaret', 'Açıklama', 'Yer', 'Kaynak, sayfa']), '|---|---|---|---|',
    ...rare.map((r) => row([`${r.title} (${r.marks.map((m) => `U+${m}`).join(', ')})${r.hoca ? ' ⚑' : ''}`, r.body, r.examples.join(', '), where(r.source)]))],
  isaretler: [row(['Bağlandığı yer', 'İşaretler']), '|---|---|',
    ...Object.entries(Object.groupBy(Object.entries(data.signs), ([, v]) => (v.startsWith('harf-') ? 'kendi harf dersi' : v))).map(([v, list]) => row([v, list.map(([m]) => `U+${m}`).join(' ')]))],
}
const docUrl = new URL('../docs/MUFREDAT.md', import.meta.url)
let doc = await readFile(docUrl, 'utf8')
for (const [name, rows] of Object.entries(TABLES)) {
  const marks = new RegExp(`(<!-- ${name} -->\\n)[^]*?(<!-- /${name} -->)`)
  if (!marks.test(doc)) throw new Error(`MUFREDAT.md: ${name} bölümü yok`)
  doc = doc.replace(marks, (_, a, b) => `${a}${rows.join('\n')}\n${b}`)
}
await writeFile(docUrl, doc)

for (const it of items.filter((x) => x.type === 'kural')) {
  console.log(it.id.padEnd(22), it.examples.length, items.filter((x) => x.part === it.id.replace('kural', 'kelime')).length, it.examples.slice(0, 8).map((r) => byRef.get(r).text).join(' '))
}
for (const g of GROUPS.keys()) console.log(`g${g + 1}`, items.filter((x) => x.part === `g${g + 1}-kelime`).map((x) => byRef.get(x.ref).text).join(' '))
console.log('ders', lessons.length, 'öge', items.length)
