/**
 * Ekrandaki heceleme hesabını (src/lib/learn/syllables.js) denetlemek için aynı kelimelerin
 * Medine yazımından çıkarılan heceleri: ayrı metin, ayrı hesap.
 */
import { phonemes } from './arabic.mjs'
import { json } from './okuma-verisi.mjs'

const surahs = new Map()
/** "sure:ayet:kelime" adresinin Medine yazımı; yoksa undefined. */
export function medina(ref) {
  const [s, v, w] = ref.split(':').map(Number)
  if (!surahs.has(s)) surahs.set(s, new Map(json(`public/data/surah-${s}.json`).verses.map((x) => [x.verse_number, x.arabic_words])))
  const text = surahs.get(s).get(v)?.[w - 1]?.replace(/^[\u06de\s]+/, '').trim() // baştaki hizb işareti
    // 108:1:1'de uzatan elif ile med işareti tek karakterle (U+0622) yazılmış.
    .replace(/(\u064e\u0651?)\u0622/, '$1\u0627\u0653')
  // Allah lafzının uzayan lâmını Medine yazımı işaretlemez.
  return text && /^[وفبتءأآاٱ]*\u0644\u0644\u0647\u0645?$/.test(text.replace(/[^\u0621-\u064a\u0671]|[\u064b-\u0652]/g, '')) ? text.replace(/(?=ه)/, '\u0670') : text
}
/** "s:a:k" ya da "s:a:k-m" → tek tek adresler. */
export const refsOf = (span) => {
  const [s, v, words] = span.split(':')
  const [from, to = from] = words.split('-').map(Number)
  return Array.from({ length: to - from + 1 }, (_, i) => `${s}:${v}:${from + i}`)
}
export const shift = (ref, by) => ref.replace(/\d+$/, (w) => Number(w) + by)

const VOWEL = { '\u064e': 'a', '\u0670': 'a', '\u064f': 'u', '\u0650': 'i', '\u0656': 'i', '\u064b': 'aN', '\u064c': 'uN', '\u064d': 'iN' }

/** Medine yazımındaki okunuştan heceler: [{ c: baştaki ünsüz, v: ünlü, long, closed, raClosed }] */
export function expectedSounds(refs) {
  const out = []
  const list = phonemes(refs.map(medina).join(' '), 'medina')
  out.raBefore = false
  for (const [i, x] of list.entries()) {
    if (x.c === 'ٱ') {
      // Tenvinden sonra okunmayan elif: araya esreli nun girer.
      if (out.at(-1)?.v.endsWith('N')) { out.at(-1).v = out.at(-1).v[0]; out.push({ c: 'ن', v: 'i', long: false, closed: false }) }
      // Uzatma, okunmayan elifin önünde düşer.
      else if (i && out.length) out.at(-1).long = false
      continue
    }
    const closes = x.s || !x.v
    if (closes && out.length) { out.at(-1).closed = true; if (x.c === 'ر' && !x.v) out.at(-1).raClosed = true }
    else if (closes && x.c === 'ر') out.raBefore = true
    if (x.v) out.push({ c: x.c, v: x.v, long: x.l, closed: false, sila: Boolean(x.sila) })
  }
  out.hamzas = list.filter((x) => x.c === 'ء').length
  return out
}

/** Ekrandaki hesabın heceleri aynı biçimde. */
export function computedSounds({ letters, syllables }) {
  return syllables.map(({ from, to, nun }, i) => {
    const l = letters[from]
    const closed = letters.slice(from + 1, to + 1).some((x) => x.sukun || x.shadda)
    if (nun) return { c: 'ن', v: 'i', long: false, closed }
    const v = VOWEL[l.vowel]
    return { c: l.hamza ? 'ء' : l.ch, v: syllables[i + 1]?.nun ? v[0] : v, long: Boolean(l.long), closed }
  })
}
const same = (c) => ({ ی: 'ي', ى: 'ي' })[c] ?? c
export const showSounds = (s) => s.map((x) => same(x.c) + x.v + (x.long ? ':' : '') + (x.closed ? '.' : '')).join(' ')

/**
 * Hesaplanan ve beklenen heceler: { mine, sounds }; aynıysa showSounds'ları eşittir.
 * Yazım farkları burada giderilir: Türkiye yazımı, durakta ya da ayet başında okunan elifi harekesiyle yazar.
 */
export function soundsOf(refs, text, analysis) {
  const sounds = expectedSounds(refs)
  const mine = computedSounds(analysis)
  if (text[0] === 'ا' && medina(refs[0]).startsWith('\u0671')) {
    sounds.hamzas++
    sounds.unshift({ ...mine[0], raClosed: sounds.raBefore })
  }
  // Sondaki zamirin uzaması yalnızca çekerle yazılır; ötreli zamir işaretsizdir, kuralı ayrıca sorulur.
  if (sounds.at(-1)?.sila) sounds.at(-1).long = mine.at(-1).long
  // Sonraki kelime vasılla başlıyorsa sondaki uzatma geçerken düşer; Türkiye yazımı onu yazmaz (6:77:2).
  if (medina(shift(refs.at(-1), 1))?.startsWith('\u0671') && !mine.at(-1).long && sounds.length) sounds.at(-1).long = false
  return { mine, sounds }
}
