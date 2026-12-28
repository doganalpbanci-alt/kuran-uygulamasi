import { clusters, show } from './arabic.mjs'
import { alignReadings, reading } from './compare.mjs'
import { EXPLAINED, LETTER_DIFFERENCES } from './explained.mjs'
import { splitByWords } from './words.mjs'

/** Kesik harfler: Medine metninde ayetin ilk kelimesi harekesizdir. */
export const isMuqattaa = (medina) => !/[\u064b-\u0650]/.test(medina.split(' ')[0])

/** Elifsiz harf iskeleti; taşıyıcısı farklı hemzeler taşıyıcı harfe iner. */
const letters = (text) =>
  [...text]
    .filter((c) => /[\u0621-\u063a\u0641-\u064a\u0671\u06cc]/.test(c) && !'اأإٱآء'.includes(c))
    .map((c) => ('یىئ'.includes(c) ? 'ي' : c === 'ؤ' ? 'و' : c))
    .join('')

/**
 * Türkiye metnini Tanzil ile okunuş düzeyinde karşılaştırır.
 * Dönen: rules (kurala göre sayılar), explained (tek tek açıklanan ayetler),
 * letterDiffs, unexplained (açıklanamayanlar; boş olmalı).
 */
export function crossCheck(verses, tanzil) {
  const rules = {}
  const explained = []
  const letterDiffs = []
  const unexplained = []
  for (const [key, medina] of tanzil) {
    const text = verses.get(key)
    if (text === undefined) {
      unexplained.push(`${key}: ayet yok`)
      continue
    }
    let pairs
    try {
      pairs = alignReadings(reading(text, 'tr'), reading(medina, 'medina'), isMuqattaa(medina))
    } catch (err) {
      unexplained.push(`${key}: ${err.message}`)
      continue
    }
    const rest = []
    for (const [a, b, code] of pairs) {
      if (code === null) continue
      if (code) for (const c of code.split('+')) rules[c] = (rules[c] ?? 0) + 1
      else rest.push(`${a ? show(a) : '-'} / ${b ? show(b) : '-'}`)
    }
    const known = EXPLAINED[key]?.diff ?? []
    if (rest.join() !== known.join()) unexplained.push(`${key}: ${rest.join(' · ') || 'beklenen fark yok'}`)
    else if (rest.length) explained.push(key)

    const differs = letters(text) !== letters(medina)
    if (differs !== key in LETTER_DIFFERENCES) unexplained.push(`${key}: açıklanmamış harf farkı`)
    else if (differs) letterDiffs.push(key)
  }
  return { rules, explained, letterDiffs, unexplained }
}

/** Metnin kendi içindeki tutarlılığı: her harf tek harekeli, cezimli ya da uzatma. */
export function selfCheck(verses, tanzil) {
  const problems = []
  for (const [key, text] of verses) {
    // Kesik harfler (ilk kelime) harekesizdir; ayetin kalanı denetlenir.
    const from = isMuqattaa(tanzil.get(key) ?? 'َ') ? clusters(`${text} `).findIndex(([c]) => c === ' ') : 0
    const sounds = reading(text, 'tr')
    sounds.forEach((s, i) => {
      if (s.at >= from && !s.v && !s.q && !sounds[i + 1]?.s) {
        problems.push(`${key}: harekesiz harf (${s.c}, ${clusters(text)[s.at].join('')})`)
      }
    })
    for (const [c, marks] of clusters(text)) {
      if (marks.match(/[\u064b-\u0650\u0652\u0656\u0670]/g)?.length > 1) {
        problems.push(`${key}: bir harfte birden çok hareke (${c}${marks})`)
      }
    }
    if (/ {2}|^ | $/.test(text)) problems.push(`${key}: fazla boşluk`)
  }
  return problems
}

/** Her ayeti kelime çözümlemesine göre böler: Map(key → parçalar). */
export function splitAll(verses, corpus) {
  const out = new Map()
  for (const [key, words] of corpus) {
    const texts = words.map((w) => w.text)
    out.set(key, splitByWords(verses.get(key), texts, isMuqattaa(texts[0])))
  }
  return out
}

/** Paket nesnesini baştan sona denetler; sorun listesi boşsa paket geçerlidir. */
export function verifyPackage(pack, { tanzil, corpus }) {
  const problems = []
  const verses = new Map(Object.entries(pack.verses).map(([k, units]) => [k, units.join('')]))
  if ([...verses.keys()].join() !== [...corpus.keys()].join()) problems.push('ayet listesi ya da sırası eksik')
  let words = 0
  for (const [key, units] of Object.entries(pack.verses)) {
    words += units.length
    if (units.length !== corpus.get(key)?.length) problems.push(`${key}: kelime sayısı tutmuyor`)
    if (units.some((u) => !u.trim())) problems.push(`${key}: boş kelime`)
  }
  if (!problems.length) {
    // Bölme, metinden yeniden hesaplanınca aynı çıkmalı.
    for (const [key, units] of splitAll(verses, corpus)) {
      if (units.join('|') !== pack.verses[key].join('|')) problems.push(`${key}: kelime sınırı farklı`)
    }
  }
  const check = crossCheck(verses, tanzil)
  problems.push(...check.unexplained.map((u) => `Tanzil farkı ${u}`), ...selfCheck(verses, tanzil))
  return { problems, words, verses: verses.size, ...check }
}
