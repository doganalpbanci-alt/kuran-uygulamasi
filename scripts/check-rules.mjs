// Derslerin hecelemesini ve yanıt anahtarlarını gerçek metin paketiyle denetler:
//
//   node scripts/check-rules.mjs [paket.json] [--liste] [--butun]
//
// Ekrandaki hesap (src/lib/learn/syllables.js, rules.js) Türkiye yazımının işaretlerine
// bakar. Burada aynı kelimenin Medine yazımından çıkarılan okunuşuyla karşılaştırılır:
// ayrı metin, ayrı hesap. Takı, zamir ve Allah lafzı sözcük çözümlemesinden (corpus) denetlenir.
// --liste kelimeleri de yazar; çıktısı depoya konmaz. --butun: heceleme Kur'an'ın bütün kelimelerinde denetlenir.
import { analyze } from '../src/lib/learn/syllables.js'
import { introExamples, markedInSpan, ruleQuestion, spanOf } from '../src/lib/learn/rules.js'
import { wordText } from '../src/lib/learn/content.js'
import { phonemes } from './lib/arabic.mjs'
import { medina, refsOf, shift, showSounds, soundsOf } from './lib/medine.mjs'
import { json, readPack } from './lib/okuma-verisi.mjs'
import { readCorpus } from './lib/sources.mjs'

const list = process.argv.includes('--liste')
const pack = readPack(process.argv.slice(2).find((a) => !a.startsWith('--')))
const corpus = await readCorpus()
const { items } = json('src/data/mufredat.json')
const segments = (ref) => { const [s, v, w] = ref.split(':'); return corpus.get(`${s}:${v}`)[w - 1].segments }

/** Okunuşa göre doğru yanıt: hangi heceler bu kuralla uzuyor, ra nasıl, hemze hangi harf? */
function letterKeyIsRight(name, question, analysis, sounds) {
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

const SUN = 'تثدذرزسشصضطظلن' // Tecvidli s. 37
/** Seçenekli soruların doğru yanıtı, Medine yazımından ve sözcük çözümlemesinden. */
const EXPECTED = {
  ra: (ref, sounds) => {
    const vowels = sounds.flatMap((x) => [...(x.c === 'ر' ? [x.v] : []), ...(x.raClosed ? [x.v] : [])]).map((v) => (v[0] === 'i' ? 'ince' : 'kalin'))
    return new Set(vowels).size === 1 ? vowels[0] : null
  },
  'el-semsi': (ref) => {
    const stem = segments(ref).slice(segments(ref).findIndex(([, , f]) => f.includes('DET')) + 1)[0]
    return stem && (SUN.includes(stem[0].replace(/[^\u0621-\u064a\u0671]|[\u064b-\u0652]/g, '')[0]) ? 'okunmaz' : 'okunur')
  },
  lafzatullah: (ref) => {
    // Lâmdan önceki son ses, Medine yazımında önceki kelimeyle birlikte.
    const refs = ref.endsWith(':1') ? [ref] : [shift(ref, -1), ref]
    const sounds = phonemes(refs.map(medina).join(' '), 'medina')
    const lam = sounds.findLastIndex((x) => x.c === 'ل' && x.s)
    const before = sounds.slice(0, lam).findLast((x) => x.v)
    return before?.v[0] === 'i' ? 'ince' : 'kalin' // Ayet başında elif üstünlü okunur.
  },
  zamir: (ref) => {
    if (!segments(ref).at(-1)[2].includes('3MS')) return null
    const sounds = phonemes(medina(ref), 'medina')
    return sounds.at(-1).sila ? 'uzar' : 'uzamaz' // Uzayan zamirin ardına Medine yazımı küçük vav ya da ye koyar.
  },
  'med-kasr': (ref, _, text, span, whole) => {
    // İşaretli harf hangi hecedeyse, Medine yazımında o hecenin uzunluğu.
    const analysis = analyze(span.text)
    const k = analysis.letters.findIndex((l) => l.start >= span.start && l.end <= span.end && (l.med || l.kasr))
    return whole[analysis.syllables.findLastIndex((s) => s.from <= k && k <= s.to)].long ? 'uzar' : 'uzamaz'
  },
  vakf: (ref) => {
    const text = medina(ref).replace(/[\u06d6-\u06dc\u06df-\u06e4\u06e7-\u06ed\s]/g, '')
    if (/ة\p{M}*$/u.test(text)) return 'he'
    if (/\u064bا?$|ا\u064b$/.test(text)) return 'ustun'
    const last = phonemes(text, 'medina').at(-1)
    return last.l && !last.sila ? 'aynen' : last.v ? 'cezim' : null
  },
}
// Durak işaretlerinin adı Unicode tablosundandır, anlamı Tecvidli s. 40'tandır.
const PAUSE = { '\u06d8': 'mutlaka', '\u0615': 'dur', '\u06da': 'dur', '\u08de': 'dur', '\u08d6': 'dur', '\u0617': 'gec', '\u08d5': 'gec', '\u08d7': 'gec', '\u06d9': 'durulmaz' }
EXPECTED['durak-dur'] = EXPECTED['durak-gec'] = (ref, sounds, text) => [...text].map((c) => PAUSE[c]).filter(Boolean).join() || null

const problems = []
const unsure = []
let words = 0
let asked = 0
for (const item of items.filter((it) => it.ref || it.examples)) {
  const name = item.type === 'kural' ? item.id.slice(6) : null
  const answers = {}
  for (const ref of [...(item.examples ?? [item.ref]), ...(item.contrast ?? [])]) {
    words++
    const span = spanOf(item, ref, pack)
    if (!span) { problems.push(`${ref}: pakette yok`); continue }
    const text = wordText(pack, ref)
    const analysis = item.part.endsWith('mukattaa') ? null : analyze(span.text) // harf adları hecelenmez
    let sounds = null
    let whole = null // komşusuyla birlikte bölümün heceleri
    if (!analysis) unsure.push(`${span.clip} (${item.part})`)
    else {
      const both = soundsOf(refsOf(span.clip), span.text, analysis)
      if (showSounds(both.mine) !== showSounds(both.sounds)) problems.push(`${ref}: heceler ${showSounds(both.mine)} / Medine ${showSounds(both.sounds)}`)
      whole = both.sounds
      sounds = span.from === span.to ? both.sounds : analyze(text) && soundsOf([ref], text, analyze(text)).sounds
      if (list) console.log(item.id, span.clip, analysis.syllables.map((s) => span.text.slice(s.start, s.end)).join(' - '))
    }
    if (!name) continue
    if (!item.contrast?.includes(ref) && !markedInSpan(item, span).length) problems.push(`${ref}: ${item.id} işareti kelimede bulunamadı`)
    const question = ruleQuestion(item, text, span)
    if (!question || introExamples(item).includes(ref)) continue
    answers[question.answer.startsWith('harf-') ? 'harf' : question.answer] = (answers[question.answer.startsWith('harf-') ? 'harf' : question.answer] ?? 0) + 1
    asked++
    const right = EXPECTED[name] ? EXPECTED[name](ref, sounds, text, span, whole) === question.answer : letterKeyIsRight(name, question, analysis, sounds)
    if (question.options.filter((o) => o.id === question.answer).length !== 1 || !right) problems.push(`${ref}: ${item.id} yanıt anahtarı uyuşmuyor (${question.answer} / ${EXPECTED[name]?.(ref, sounds, text, span, whole)})`)
  }
  if (name) console.log(`${item.title}: ${item.examples.length} örnek${item.contrast ? ` + ${item.contrast.length} karışık` : ''}; otomatik sorulan ${Object.values(answers).reduce((a, b) => a + b, 0)}${EXPECTED[name] ? ` (${Object.entries(answers).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}`)
}
console.log(`Kelime: ${words} · hecelenen: ${words - unsure.length} · emin olunamayan: ${unsure.length}${unsure.length ? `\n  ${unsure.join(', ')}` : ''}\nOtomatik soru: ${asked}`)

// Açıklanmış metin farkları (docs/TURKIYE-YAZIMI.md): bu ayetlerde iki metnin okunuşu gerçekten ayrıdır.
const EXPLAINED = ['2:72', '33:10', '68:6', '76:15', '6:20', '6:93', '8:60', '22:72', '42:15', '20:1'] // 20:1 hurûf-ı mukattaadır
if (process.argv.includes('--butun')) {
  let n = 0
  let silent = 0
  for (const [key, units] of Object.entries(pack.verses)) {
    for (let w = 1; w <= units.length; w++) {
      const ref = `${key}:${w}`
      const text = wordText(pack, ref)
      if (!text) continue
      const before = /^\u0627(?!\p{M})/u.test(text) && w > 1 ? wordText(pack, shift(ref, -1)) : null
      for (const [refs, shown] of [[[ref], text], ...(before ? [[[shift(ref, -1), ref], `${before} ${text}`]] : [])]) {
        const analysis = analyze(shown)
        n++
        if (!analysis) { silent++; continue }
        const { mine, sounds } = soundsOf(refs, shown, analysis)
        if (showSounds(mine) !== showSounds(sounds) && !EXPLAINED.includes(key)) problems.push(`${refs.join('+')}: heceler ${showSounds(mine)} / Medine ${showSounds(sounds)}`)
      }
    }
  }
  console.log(`Bütün Kur'an: ${n} kelime ve bölüm, susulan ${silent}; metin farkı açıklanmış ayet ${EXPLAINED.length}`)
}
console.log(`Uyuşmayan: ${problems.length}`)
for (const p of problems) console.error(`  ${p}`)
process.exit(problems.length ? 1 : 0)
