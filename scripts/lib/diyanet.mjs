/**
 * Diyanet'in Word metnini ayetlere böler ve rehber metinle (açık kopya)
 * karakter karakter karşılaştırır.
 *
 * Asıl kaynak Word'dür. Rehber yalnızca ayetin nerede başlayıp bittiğini
 * bulmaya ve iki anlama gelebilen kodları ayırmaya yarar; Word'de farklı olan
 * her karakter fark olarak listelenir, rehberle değiştirilmez.
 */

const TATWEEL = '\u0640'
const LETTERS = /[\u0621-\u063a\u0641-\u064a\u0671\u06a9\u06cc\u06be\u06c0-\u06c3]/

/** Standart kod → Diyanet'in Hamdullah yazı tipi için kullandığı kod. */
const TO_WORD = {
  '\u06cc': '\u064a', '\u0656': '\u06ea', '\u0615': '\u06dc', '\u0617': '\u06d8',
  '\u08d5': '\u06d6', '\u08d6': '\u06df', '\u08d7': '\u06d7', '\u08de': '\u06e0',
  '\u06d8': '\u06e2', '\u08d9': '\u06e8', '\u08d1': '\u06ec', '\u08d2': '\u06eb',
}
const FROM_WORD = Object.fromEntries(Object.entries(TO_WORD).map(([a, b]) => [b, a]))

export const toWordCodes = (text) => [...text].map((c) => TO_WORD[c] ?? c).join('')

// Ayet numarası, süs, ayraç ve yazı tipine özel simgeler: metin değildir.
const SEPARATOR = /[\s\u00a0\u2000-\u200b\u202f\u3000\ue000-\uf8ff\ufd3e\ufd3f\u06dd\u06de\u06e9\u0660-\u0669\u06f0-\u06f9\d()[\]{}*.,:;«»"'\-–—/|_﴿﴾]+/
// Yalnızca görünmez yön ve birleştirme denetimleri.
const INVISIBLE = /[\u200c-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00ad]/g

/**
 * Karşılaştırmada fark sayılmayanlar: sayfa yaslama uzatması (işaret taşıyan
 * uzatma harfin parçasıdır, kalır), görünmez denetimler ve aynı harf
 * üzerindeki işaretlerin yazılış sırası (Unicode'a göre eşdeğer).
 */
const plain = (text) =>
  text
    .replace(INVISIBLE, '')
    .replace(/\u0640+(?=[\u064b-\u065f])/g, TATWEEL)
    .replace(/\u0640(?![\u064b-\u065f])/g, '')

const wordForm = (text) => plain(text).normalize('NFC')
/** Standart kodlu metnin karşılaştırma biçimi. */
export const comparable = (text) => wordForm(toWordCodes(text))

const skeleton = (token) =>
  [...token.normalize('NFD')]
    .filter((c) => LETTERS.test(c))
    .map((c) => ('أإآٱ'.includes(c) ? 'ا' : 'یىئ'.includes(c) ? 'ي' : c === 'ؤ' ? 'و' : c))
    .join('')

/** Myers farkı: ortak [i, j] çiftleri. */
function commonPairs(a, b, limit = 6000) {
  const max = Math.min(a.length + b.length, limit)
  const v = new Map([[1, 0]])
  const trace = []
  for (let d = 0; d <= max; d++) {
    const row = new Int32Array(2 * d + 1)
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))
        ? v.get(k + 1) ?? 0
        : v.get(k - 1) + 1
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x++
      v.set(k, x)
      row[k + d] = x
      if (x >= a.length && x - k >= b.length) {
        trace.push(row)
        return backtrack(trace, a.length, b.length)
      }
    }
    trace.push(row)
  }
  throw new Error('Word metni rehberden çok farklı; doğru dosya mı? (Hamdullah yazılı Word dosyası gerekir.)')
}

function backtrack(trace, n, m) {
  const pairs = []
  let x = n
  let y = m
  for (let d = trace.length - 1; d >= 0; d--) {
    const k = x - y
    const at = (kk) => (Math.abs(kk) <= d - 1 ? trace[d - 1][kk + d - 1] : -1)
    let px = 0
    let py = 0
    if (d > 0) {
      const pk = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1
      px = at(pk)
      py = px - pk
    }
    while (x > px && y > py && x > 0 && y > 0) pairs.push([--x, --y])
    x = px
    y = py
  }
  return pairs.reverse()
}

/**
 * guide: Map("sure:ayet" → metin). Dönen:
 *   verses:   Map("sure:ayet" → Word'deki metin, standart kodla)
 *   diffs:    [{ key, word, guide }] karakteri farklı ayetler
 *   numbers:  Word'deki ayet numaralarından kaçı ayet sınırına oturuyor
 *   headings: ayetlerin dışında kalan parçalar (sure adı, besmele…)
 */
export function readDiyanet(text, guide) {
  // Belge Hamdullah kodlu değil de standart kodluysa aynı koda getirilir.
  if (text.includes('\u0656')) text = toWordCodes(text)
  const doc = []
  const numberAfter = [] // parçadan sonraki ayet numarası (varsa)
  for (const piece of text.split(new RegExp(`(${SEPARATOR.source})`, 'u'))) {
    if (new RegExp(`^${SEPARATOR.source}$`, 'u').test(piece)) {
      const digits = [...piece.normalize('NFKC')].map((c) => {
        const code = c.codePointAt(0)
        return code >= 0x660 && code <= 0x669 ? code - 0x660 : code >= 0x6f0 && code <= 0x6f9 ? code - 0x6f0 : c
      }).join('').match(/\d+/)
      if (digits && doc.length) numberAfter[doc.length - 1] ??= Number(digits[0])
    } else if (plain(piece)) doc.push(plain(piece))
  }
  const tokens = [] // { key, text }
  for (const [key, verse] of guide) {
    for (const t of verse.split(' ')) if (t) tokens.push({ key, text: t })
  }

  const G = tokens.map((t) => skeleton(t.text))
  const W = doc.map(skeleton)
  const pairs = commonPairs(G, W)

  // Her Word parçası hangi ayete ait? Eşleşenler belli; aradakiler komşudan.
  const owner = Array(doc.length).fill(null)
  for (const [g, w] of pairs) owner[w] = g
  const surah = (g) => tokens[g].key.split(':')[0]
  const startsSurah = (g) => g === tokens.length || g === 0 || surah(g) !== surah(g - 1)

  const headings = []
  // Ayetin Word'deki parçaları, belge sırasıyla (doc içindeki yerleri).
  const parts = new Map([...guide.keys()].map((k) => [k, []]))
  // Başlıktaki bir kelime ayetinkiyle aynıysa (sure adı, ilk kelimeyle aynı)
  // eşleme yanlış kopyayı seçebilir. Fazlalık bloğu bu durumda sağa ya da
  // sola kaydırılıp sure sınırına oturtulur; kayan kelimeler birebir aynıdır.
  for (let w = 0; w < doc.length; w++) {
    if (owner[w] !== null) continue
    let end = w
    while (end < doc.length && owner[end] === null) end++
    const g = w ? owner[w - 1] + 1 : 0
    if ((owner[end] ?? tokens.length) === g && !startsSurah(g)) {
      let n = 0
      while (!startsSurah(g - n) && w - n > 0 && owner[w - n - 1] === g - n - 1 && W[w - n - 1] === W[end - n - 1]) n++
      if (startsSurah(g - n)) {
        for (let i = 1; i <= n; i++) [owner[end - i], owner[w - i]] = [owner[w - i], null]
      } else {
        n = 0
        while (!startsSurah(g + n) && end + n < doc.length && owner[end + n] === g + n && W[w + n] === W[end + n]) n++
        if (startsSurah(g + n)) {
          for (let i = 0; i < n; i++) [owner[w + i], owner[end + i]] = [owner[end + i], null]
        }
      }
    }
    w = end
  }

  for (let w = 0; w < doc.length; w++) {
    if (owner[w] !== null) {
      parts.get(tokens[owner[w]].key).push(w)
      continue
    }
    let end = w
    while (end < doc.length && owner[end] === null) end++
    const g = w ? owner[w - 1] + 1 : 0
    if ((owner[end] ?? tokens.length) === g && startsSurah(g)) {
      headings.push({ before: tokens[g]?.key ?? 'son', text: doc.slice(w, end).join(' ') })
    } else {
      // Ayet içindeki fazlalık ya da değişmiş kelime: o ayetin farkıdır.
      const own = parts.get(tokens[Math.min(g, tokens.length - 1)].key)
      for (let i = w; i < end; i++) own.push(i)
    }
    w = end - 1
  }

  const verses = new Map()
  const diffs = []
  const numbers = { ok: 0, wrong: 0 }
  for (const [key, expected] of guide) {
    const own = parts.get(key)
    const raw = own.map((i) => doc[i]).join(' ')
    const number = numberAfter[own.at(-1)]
    if (number !== undefined) numbers[number === Number(key.split(':')[1]) ? 'ok' : 'wrong']++
    if (wordForm(raw) === comparable(expected)) {
      // Karakterler aynı (kod ve işaret sırası dışında): standart kodlu hâli.
      verses.set(key, expected)
    } else {
      const word = fromWordCodes(raw, expected)
      verses.set(key, word)
      diffs.push({ key, word, guide: expected })
    }
  }
  return { verses, diffs, headings, numbers }
}

/**
 * Hamdullah kodlu metni standart koda çevirir. Bir kod iki işaret olabiliyorsa
 * (U+06DC: ط durağı ya da sekte sîni) rehberde aynı yerdeki işarete bakılır.
 */
function fromWordCodes(raw, guide) {
  const words = guide.split(' ')
  return raw
    .split(' ')
    .map((token, i) => {
      const literal = new Set([...(words[i] ?? '')].filter((c) => c in FROM_WORD))
      return [...token].map((c) => (literal.has(c) ? c : FROM_WORD[c] ?? c)).join('')
    })
    .join(' ')
}

const name = (c) => (c === ' ' ? 'boşluk' : `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)

/** Farkı okunur hâle getirir: ortak baş/son dışında kalan parça ve kodları. */
export function describeDiff({ key, word, guide }) {
  const [a, b] = [comparable(word), comparable(guide)].map((t) => [...t])
  let s = 0
  while (s < a.length && s < b.length && a[s] === b[s]) s++
  let e = 0
  while (e < a.length - s && e < b.length - s && a.at(-1 - e) === b.at(-1 - e)) e++
  const part = (t) => t.slice(s, t.length - e).map(name).join(' ') || '(yok)'
  return `${key}\n  Word:       ${word}\n  Açık kopya: ${guide}\n  fark:       Word ${part(a)} | kopya ${part(b)}`
}
