import { clusters } from './arabic.mjs'
import { alignReadings, reading } from './compare.mjs'

/** Küme sırasını metindeki karakter konumuna çevirir. */
function clusterOffsets(text) {
  const offsets = []
  let at = 0
  for (const ch of text) {
    // clusters() her taban için yeni küme açar, işaretleri öncekine ekler.
    const n = clusters(offsets.length ? `ا${ch}` : ch).length - (offsets.length ? 1 : 0)
    if (n > 0) offsets.push(at)
    at += ch.length
  }
  return offsets
}

/**
 * Türkiye metnini, sözcük çözümlemesinin kelimelerine böler.
 *
 * Dönen dizi `words` ile aynı uzunluktadır ve parçaların birleşimi metnin
 * tam kendisidir: hiçbir karakter eklenmez, silinmez, değiştirilmez.
 *   "يَٰٓأَيُّهَا"        → "یَٓا اَیُّهَا "      (bir kelime, Türkiye yazımında iki)
 *   "ذُو" + "ٱلْفَضْلِ"  → "ذُو" + "الْفَضْلِ "  (iki kelime, bitişik yazılmış)
 */
export function splitByWords(text, words, muqattaa) {
  const medina = words.join(' ')
  const A = reading(text, 'tr')
  const B = reading(medina, 'medina')
  const pairs = alignReadings(A, B, muqattaa)

  // Medine metnindeki her sesin kelime sırası.
  const wordOf = []
  clusters(medina).reduce((w, [ch], i) => {
    wordOf[i] = w
    return ch === ' ' ? w + 1 : w
  }, 0)

  const cl = clusters(text)
  const offsets = clusterOffsets(text)
  if (offsets.length !== cl.length) throw new Error('küme konumları tutmuyor')

  const cuts = Array(words.length).fill(null)
  cuts[0] = 0
  pairs.forEach(([a, b], k) => {
    if (!b) return
    const w = wordOf[b.at]
    if (cuts[w] !== null) return
    // Kelimenin ilk sesi: karşılığı yoksa eşlemede hemen önceki/sonraki ses.
    const before = pairs[k - 1]
    const start = before && before[0] && !before[1] && before[2] === 'VASIL_BASI' ? before[0] : a
    if (!start) return
    let at = start.at
    // Okunmayan baş harfler (vasıl elifi) de kelimeye aittir.
    while (at > 0 && cl[at - 1][0] === 'ا' && !cl[at - 1][1] && start.wasl === at - 1) at--
    cuts[w] = offsets[at]
  })
  if (cuts.includes(null)) throw new Error(`eşlenemeyen kelime: ${words[cuts.indexOf(null)]}`)
  return cuts.map((c, i) => text.slice(c, cuts[i + 1] ?? text.length))
}
