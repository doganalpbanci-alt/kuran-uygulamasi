// 2. basamağın hecelemesini ve yanıt anahtarlarını gerçek metin paketiyle denetler:
//
//   node scripts/check-rules.mjs [paket.json] [--liste]
//
// Ekrandaki hesap (src/lib/learn/syllables.js, rules.js) Türkiye yazımının işaretlerine
// bakar. Burada aynı kelimenin Medine yazımından çıkarılan okunuşuyla karşılaştırılır:
// ayrı metin, ayrı hesap. --liste kelimeleri de yazar; çıktısı depoya konmaz.
import { analyze } from '../src/lib/learn/syllables.js'
import { introExamples, markedParts, ruleQuestion } from '../src/lib/learn/rules.js'
import { wordText } from '../src/lib/learn/content.js'
import { phonemes } from './lib/arabic.mjs'
import { json, readPack } from './lib/okuma-verisi.mjs'

const list = process.argv.includes('--liste')
const pack = readPack(process.argv.slice(2).find((a) => !a.startsWith('--')))
const { items } = json('src/data/mufredat.json')
const surahs = new Map()
const medina = (ref) => {
  const [s, v, w] = ref.split(':').map(Number)
  if (!surahs.has(s)) surahs.set(s, new Map(json(`public/data/surah-${s}.json`).verses.map((x) => [x.verse_number, x.arabic_words])))
  return surahs.get(s).get(v)?.[w - 1]?.replace(/^[\u06de\s]+/, '').trim() // baştaki hizb işareti
    // 108:1:1'de uzatan elif ile med işareti tek karakterle (U+0622) yazılmış.
    .replace(/(\u064e\u0651?)\u0622/, '$1\u0627\u0653')
}
const VOWEL = { '\u064e': 'a', '\u0670': 'a', '\u064f': 'u', '\u0650': 'i', '\u0656': 'i', '\u064b': 'aN', '\u064c': 'uN', '\u064d': 'iN' }

/** Medine yazımındaki okunuştan heceler: [{ v: ünlü, long, closed, c: baştaki ünsüz }] */
function expected(text) {
  const out = []
  for (const x of phonemes(text, 'medina')) {
    if (x.s && out.length) out.at(-1).closed = true
    if (x.v) out.push({ c: x.c, v: x.v, long: x.l && !x.sila, closed: false })
    else if (out.length) out.at(-1).closed = true
  }
  return out
}
function computed({ letters, syllables }) {
  return syllables.map(({ from, to }) => ({
    c: letters[from].hamza ? 'ء' : letters[from].ch, v: VOWEL[letters[from].vowel], long: Boolean(letters[from].long),
    closed: to > from && (letters[to].sukun || letters[to].shadda),
  }))
}
const same = (c) => ({ ی: 'ي', ى: 'ي', ة: 'ة' })[c] ?? c
const show = (s) => s.map((x) => same(x.c) + x.v + (x.long ? ':' : '') + (x.closed ? '.' : '')).join(' ')

/** Okunuşa göre doğru yanıt: hangi heceler bu kuralla uzuyor, ra nasıl, hemze hangi harf? */
function keyIsRight(name, question, analysis, sounds) {
  if (name === 'ra') {
    const ra = sounds.flatMap((x, i) => (x.c === 'ر' ? [x.v] : sounds.raClosed?.[i] ? [x.v] : []))
    return ra.length > 0 && ra.every((v) => (v[0] === 'i' ? 'ince' : 'kalin') === question.answer)
  }
  const at = (id) => analysis.letters.findIndex((l) => `harf-${l.start}` === id)
  const k = at(question.answer)
  if (name === 'hemze') {
    const others = question.options.filter((o) => o.id !== question.answer).map((o) => analysis.letters[at(o.id)])
    // Hemze sayısı, Medine okunuşundaki hemze sayısıyla aynı olmalı.
    const count = analysis.letters.filter((l) => l.hamza).length
    return count === sounds.hamzas && 'اءؤئـ'.includes(analysis.letters[k].ch) && others.every((l) => !'اءؤئـ'.includes(l.ch))
  }
  const longAt = (i) => { const s = analysis.syllables.findIndex((x) => x.from === i); return s >= 0 && sounds[s].long }
  return longAt(k) && question.options.every((o) => o.id === question.answer || !longAt(at(o.id)))
}

const problems = []
let words = 0
let asked = 0
const unsure = []
for (const item of items.filter((it) => it.stage <= 2 && (it.ref || it.examples))) {
  const name = item.type === 'kural' ? item.id.slice(6) : null
  const auto = []
  for (const ref of item.examples ?? [item.ref]) {
    words++
    const text = wordText(pack, ref)
    const analysis = text && analyze(text)
    if (!analysis) { unsure.push(ref); continue }
    const sounds = expected(medina(ref))
    // Cezimli ra hecenin sonundadır; hangi hecede olduğu Medine okunuşundan alınır.
    sounds.raClosed = []
    let n = -1
    for (const x of phonemes(medina(ref), 'medina')) { if (x.c === 'ر' && (!x.v || x.s)) sounds.raClosed[n] = !x.v || sounds.raClosed[n]; if (x.v) n++ }
    sounds.hamzas = phonemes(medina(ref), 'medina').filter((x) => x.c === 'ء').length
    const mine = computed(analysis)
    // Ayet başında Türkiye yazımı vasıl elifini harekesiyle yazar; Medine yazımı harekesini yazmaz.
    if (text[0] === 'ا' && medina(ref).startsWith('\u0671')) {
      sounds.hamzas++
      sounds.unshift(mine[0])
      sounds.raClosed.unshift(sounds.raClosed[-1])
    }
    // Sonraki kelime vasılla başlıyorsa sondaki uzatma geçerken düşer; Türkiye yazımı onu yazmaz (6:77:2).
    const next = medina(ref.replace(/\d+$/, (w) => Number(w) + 1))
    if (next?.startsWith('\u0671') && !mine.at(-1).long) sounds.at(-1).long = false
    if (show(mine) !== show(sounds)) problems.push(`${ref}: heceler ${show(mine)} / Medine ${show(sounds)}`)
    if (list) console.log(item.id, ref, analysis.syllables.map((s) => text.slice(s.start, s.end)).join(' - '))
    if (!name) continue
    if (!markedParts(item, text).length) problems.push(`${ref}: ${item.id} işareti kelimede bulunamadı`)
    const question = ruleQuestion(item, text)
    if (!question || introExamples(item).includes(ref)) continue
    auto.push(ref)
    if (question.options.filter((o) => o.id === question.answer).length !== 1 || !keyIsRight(name, question, analysis, sounds)) problems.push(`${ref}: ${item.id} yanıt anahtarı uyuşmuyor`)
  }
  asked += auto.length
  if (name) console.log(`${item.title}: ${item.examples.length} kelime, tanıtım dışı ${item.examples.length - introExamples(item).length}; otomatik sorulan ${auto.length}`)
}
console.log(`Kelime: ${words} · hecelenen: ${words - unsure.length} · emin olunamayan: ${unsure.length}${unsure.length ? ` (${unsure.join(', ')})` : ''} · otomatik soru: ${asked}`)
console.log(`Uyuşmayan: ${problems.length}`)
for (const p of problems) console.error(`  ${p}`)
process.exit(problems.length ? 1 : 0)
