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

const toWordCodes = (text) => [...text].map((c) => TO_WORD[c] ?? c).join('')

// Metin olmayan ayraçlar. Boşluk, rakam ve ayraç dışındakiler sayılıp raporlanır.
const SEPARATOR = /[\s\u00a0\u2000-\u200b\u202f\u3000\ue000-\uf8ff\ufd3e\ufd3f\u06dd\u06de\u06e9\u0660-\u0669\u06f0-\u06f9\d()[\]{}*.,:;«»"'\-–—/|_﴿﴾]+/
const EXPECTED_SEPARATOR = /[\s\u00a0\u2000-\u200b\u202f\u3000\ufd3e\ufd3f\u06dd\u0660-\u0669\u06f0-\u06f9\d()[\]{}﴿﴾]/
const PRIVATE_USE = /[\ue000-\uf8ff]/
// Yalnızca görünmez yön ve birleştirme denetimleri.
const INVISIBLE = /[\u200c-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00ad]/g

/** Sayfa yaslama uzatmasını atar; işaret taşıyan uzatma harfin parçasıdır, kalır. */
const unjustified = (text) =>
  text.replace(/\u0640+(?=[\u064b-\u065f])/g, TATWEEL).replace(/\u0640(?![\u064b-\u065f])/g, '')

/**
 * Karşılaştırmada fark sayılmayanlar: sayfa yaslama uzatması, görünmez
 * denetimler ve aynı harf üzerindeki işaretlerin yazılış sırası (Unicode'a
 * göre eşdeğer).
 */
const wordForm = (text) => unjustified(text.replace(INVISIBLE, '')).normalize('NFC')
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

/** Ayraçtaki bütün sayılar. */
const numbersIn = (piece) => {
  const digits = [...piece]
    .map((c) => {
      const code = c.codePointAt(0)
      return code >= 0x660 && code <= 0x669 ? code - 0x660 : code >= 0x6f0 && code <= 0x6f9 ? code - 0x6f0 : c
    })
    .join('')
    .match(/\d+/g)
  return (digits ?? []).map(Number)
}

/**
 * guide: Map("sure:ayet" → metin); names: { [sure]: Arapça adı }. Dönen:
 *   verses: Map("sure:ayet" → Word'deki metin, standart kodla)
 *   issues: [{ key, text, blocking? }] — ayet metni farkları ile Word'de açıklanması
 *           gereken her şey. Boş değilse metin onaylanamaz.
 *   notes:  bilgi satırları (atılan ayraçlar, başlık sayısı…)
 *
 * issues anahtarları: "2:259" (metin farkı), "numara 2:5", "numaralar",
 * "başlık 2:1", "başlıklar", "simgeler", "belirsiz 18:1" (blocking: gerekçeyle
 * de geçilemez).
 */
export function readDiyanet({ text, symbols = 0 }, guide, names = {}) {
  // Çeker (U+0656) yalnızca standart kodda vardır. Standart kodlu belge
  // çevrilmeden karşılaştırılır; iki anlamlı kod sorunu orada yoktur.
  const standard = text.includes('\u0656')
  const comparable = (t) => wordForm(standard ? t : toWordCodes(t))

  const doc = [] // ham parçalar
  const numberAfter = [] // parçadan sonraki sayılar
  const leading = [] // belgenin ilk kelimesinden önceki sayılar
  const dropped = new Map()
  for (const piece of text.split(new RegExp(`(${SEPARATOR.source})`, 'u'))) {
    if (!piece) continue
    if (new RegExp(`^${SEPARATOR.source}$`, 'u').test(piece)) {
      for (const c of piece) if (!EXPECTED_SEPARATOR.test(c)) dropped.set(c, (dropped.get(c) ?? 0) + 1)
      const numbers = numbersIn(piece)
      if (numbers.length && doc.length) (numberAfter[doc.length - 1] ??= []).push(...numbers)
      else leading.push(...numbers)
    } else if (wordForm(piece)) doc.push(piece)
  }
  const tokens = [] // { key, text }
  for (const [key, verse] of guide) {
    for (const t of verse.split(' ')) if (t) tokens.push({ key, text: t })
  }
  const keys = [...guide.keys()]
  const nextKey = new Map(keys.map((k, i) => [k, keys[i + 1] ?? null]))
  const surahOf = (key) => key.split(':')[0]

  const G = tokens.map((t) => skeleton(t.text))
  const W = doc.map(skeleton)
  const owner = Array(doc.length).fill(null)
  for (const [g, w] of commonPairs(G, W)) owner[w] = g
  const startsSurah = (g) =>
    g === tokens.length || g === 0 || surahOf(tokens[g].key) !== surahOf(tokens[g - 1].key)

  const parts = new Map(keys.map((k) => [k, []])) // ayet → doc içindeki yerler
  // Başlıktaki bir kelimenin harfleri ayetinkiyle aynıysa (sure adı, ilk
  // kelimeyle aynı) eşleme yanlış kopyayı seçebilir. Fazlalık bloğu bu durumda
  // sağa ya da sola kaydırılıp sure sınırına oturtulur. Kayan kelimeler de
  // aşağıda karakter karakter karşılaştırılır.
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

  const besmele = guide.has('1:1') ? guide.get('1:1').split(' ').map(comparable) : []
  const besmeleAt = (from, to) => {
    for (let i = to - besmele.length; i >= from; i--) {
      if (besmele.length && besmele.every((t, k) => wordForm(doc[i + k]) === t)) return i
    }
    return -1
  }
  const hasNumbers = numberAfter.some(Boolean)
  const headings = [] // { key, from, to }
  for (let w = 0; w < doc.length; w++) {
    if (owner[w] !== null) {
      parts.get(tokens[owner[w]].key).push(w)
      continue
    }
    let end = w
    while (end < doc.length && owner[end] === null) end++
    const g = w ? owner[w - 1] + 1 : 0
    // Ayet numarası, fazla kelimenin önceki ayete mi sonrakine mi ait olduğunu
    // gösterir: numaradan önce gelen önceki ayettendir.
    let key = tokens[g]?.key ?? null
    const previous = g ? tokens[g - 1].key : null
    if (previous && key !== previous && hasNumbers && !numberAfter[w - 1]) key = previous
    let i = w
    while (i < end) {
      const opensSurah = key === null || key.endsWith(':1')
      if (opensSurah && !(key && parts.get(key).length)) {
        // Sure başlığı: ad + besmele. Besmeleden sonrası ayetindir.
        const at = besmeleAt(i, end)
        const replaced = (owner[end] ?? tokens.length) - tokens.findIndex((t) => t.key === key)
        const to = at >= 0 && key !== '1:1' ? at + besmele.length : key === null || replaced <= 0 ? end : Math.max(i, end - replaced)
        if (to > i) headings.push({ key, from: i, to })
        i = to
        if (i >= end) break
      }
      if (key === null) break
      parts.get(key).push(i)
      if (numberAfter[i]) key = nextKey.get(key)
      i++
    }
    w = end - 1
  }

  const issues = []
  const notes = []
  const verses = new Map()
  for (const [key, expected] of guide) {
    const own = parts.get(key)
    const raw = own.map((i) => doc[i]).join(' ')
    if (wordForm(raw) === comparable(expected)) {
      // Karakterler aynı (kod ve işaret sırası dışında): standart kodlu hâli.
      verses.set(key, expected)
    } else {
      const ambiguous = []
      const word = own
        .map((i) => {
          const pair = owner[i] === null ? null : tokens[owner[i]].text
          if (pair && wordForm(doc[i]) === comparable(pair)) return pair
          if (standard) return visible(doc[i])
          const code = [...doc[i]].find((c) => AMBIGUOUS.includes(c) && expected.includes(c))
          if (code) ambiguous.push(`${name(code)}, ${doc[i]}`)
          return fromWordCodes(doc[i], pair ?? '')
        })
        .join(' ')
      if (comparable(word) !== wordForm(raw)) throw new Error(`${key}: Word metni standart koda çevrilemedi`)
      verses.set(key, word)
      issues.push({ key, text: describeDiff(word, expected, comparable) })
      if (ambiguous.length) {
        issues.push({
          key: `belirsiz ${key}`,
          blocking: true,
          text: `bu ayette iki anlamı olan kod, farklı yazılmış kelimede: ${ambiguous.join(' · ')}. Hangi işaret olduğu bilinemez; gerekçeyle geçilemez.`,
        })
      }
    }
  }

  // Ayet numaraları: her ayetin son kelimesinden sonra, yalnızca orada.
  if (!hasNumbers) {
    issues.push({ key: 'numaralar', text: 'Word’de ayet numarası bulunamadı; ayet sınırları denetlenemedi.' })
  } else {
    for (const key of keys) {
      const own = parts.get(key)
      const found = own.flatMap((i) => (numberAfter[i] ?? []).map((n) => [i, n]))
      const expected = Number(key.split(':')[1])
      if (!(found.length === 1 && found[0][0] === own.at(-1) && found[0][1] === expected)) {
        issues.push({
          key: `numara ${key}`,
          text: `ayetin sonunda ${expected} beklenirken: ${found.map(([, n]) => n).join(', ') || 'numara yok'}`,
        })
      }
    }
  }

  // Başlıklar: "سورة <ad>" ve besmele. Beklenen biçimde olmayan her şey listelenir.
  const seen = new Set()
  const oddTitles = []
  for (const { key, from, to } of headings) {
    const surah = key && surahOf(key)
    const full = doc.slice(from, to).join(' ')
    const label = full.length > 600 ? `${full.slice(0, 600)} … (kısaltıldı)` : full
    const at = besmeleAt(from, to)
    const titleEnd = at >= 0 ? at : to
    const title = W.slice(from, titleEnd).join('')
    const wantsBesmele = key && !['1', '9'].includes(surah)
    const numbered = numberAfter.slice(from, to).some(Boolean) || (from === 0 && leading.length > 0)
    const structural =
      key === null || seen.has(key) || (at >= 0 && at + besmele.length !== to) || (at >= 0) !== wantsBesmele ||
      numbered || titleEnd - from > 12 || besmeleAt(from, titleEnd) >= 0 ||
      W[from] !== skeleton('سورة') || W.slice(from, to).includes('')
    seen.add(key)
    if (structural) issues.push({ key: `başlık ${key ?? 'son'}`, text: label })
    else if (title !== skeleton(`سورة${names[surah] ?? ''}`)) {
      // Besmele yoksa başlığın nerede bittiği belli değildir; topluca kabul edilemez.
      if (wantsBesmele) oddTitles.push(`${key}: ${label}`)
      else issues.push({ key: `başlık ${key}`, text: label })
    }
  }
  for (const key of keys) {
    if (key.endsWith(':1') && !seen.has(key)) issues.push({ key: `başlık ${key}`, text: 'sure başlığı yok' })
  }
  if (oddTitles.length) issues.push({ key: 'başlıklar', text: `adı beklenenden farklı:\n  ${oddTitles.join('\n  ')}` })

  const list = (entries) => entries.map(([c, n]) => `${name(c)} ×${n}`).join(', ')
  const privateUse = [...dropped].filter(([c]) => PRIVATE_USE.test(c))
  const other = [...dropped].filter(([c]) => !PRIVATE_USE.test(c))
  if (privateUse.length || symbols) {
    issues.push({ key: 'simgeler', text: `okunamayan yazı tipi simgesi: ${[list(privateUse), symbols && `w:sym ×${symbols}`].filter(Boolean).join(', ')}` })
  }
  notes.push(`Sure başlığı: ${headings.length}`)
  if (other.length) notes.push(`Metin sayılmayan işaretler: ${list(other)}`)
  return { verses, issues, notes }
}

// Word'de hem kendi anlamıyla hem Hamdullah koduyla geçebilen işaretler.
const AMBIGUOUS = ['\u06dc', '\u06ea', '\u06eb', '\u06ec']

/** U+200C harf birleşimini ayırdığı için kalır; diğer görünmezler atılır. */
const visible = (raw) =>
  unjustified(
    raw.replace(INVISIBLE, (c) => (c === '\u200c' ? c : '')).replace(/\u200c(?=[\u064b-\u065f])/g, ''),
  )

/**
 * Hamdullah kodlu kelimeyi standart koda çevirir. Word yâ'nın iki standart
 * kodunu (U+064A, U+06CC) ayırmaz; aynı harf olduğu için rehberdeki sıra izlenir.
 */
function fromWordCodes(raw, guideWord) {
  const yehs = [...guideWord].filter((c) => c === '\u064a' || c === '\u06cc')
  return [...visible(raw)]
    .map((c) => (c === '\u064a' && yehs.shift()) || (FROM_WORD[c] ?? c))
    .join('')
}

const name = (c) => (c === ' ' ? 'boşluk' : `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)

/** Farkı okunur hâle getirir: ortak baş/son dışında kalan parça ve kodları. */
function describeDiff(word, guide, comparable) {
  const [a, b] = [comparable(word), comparable(guide)].map((t) => [...t])
  let s = 0
  while (s < a.length && s < b.length && a[s] === b[s]) s++
  let e = 0
  while (e < a.length - s && e < b.length - s && a.at(-1 - e) === b.at(-1 - e)) e++
  const part = (t) => t.slice(s, t.length - e).map(name).join(' ') || '(yok)'
  return `fark: Word ${part(a)} | kopya ${part(b)}\n  Word:       ${word}\n  Açık kopya: ${guide}`
}
