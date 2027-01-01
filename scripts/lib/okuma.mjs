/**
 * Türkiye yazımıyla bir kelimeyi okumak için hangi bilgiler gerekir?
 *
 * Motorun metin kapısı yalnızca işaretlere bakar; oysa aynı elif bir yerde
 * uzatır, bir yerde okunmaz. Müfredatın örnekleri bu yüzden bilgi düzeyinde
 * denetlenir: needs() kelimenin istediği bilgilerin adlarını döner.
 *
 * "!" ile başlayan adlar hiçbir derste öğretilmez; kelime örnek olamaz. Kâri
 * kelimeyi ayet içinde okur: komşu kelime ya da duruş sesi değiştiriyorsa
 * kaydı örnekle uyuşmaz.
 */
import { clusters, M } from './arabic.mjs'

const MARK = {
  [M.fatha]: 'ustun', [M.kasra]: 'esre', [M.damma]: 'otre',
  [M.sukun]: 'cezm', [M.shadda]: 'sedde',
  [M.fathatan]: 'iki-ustun', [M.kasratan]: 'iki-esre', [M.dammatan]: 'iki-otre',
  [M.dagger]: 'asar', [M.subscriptAlef]: 'ceker', [M.madda]: 'med-isareti',
  [M.circleFilled]: 'med-kelimesi', [M.circle]: 'kasr', [M.noonKasra]: 'tenvin-gecis',
}
// Diyanet, Tecvidli Elifbâ s. 40: durmanın / geçmenin öne çıktığı işaretler.
const STOP = Object.fromEntries([
  ...'\u06d8\u0615\u06da\u08de\u08d6'].map((m) => [m, 'secavend-dur'])
  .concat([...'\u0617\u08d5\u08d7\u06d9'].map((m) => [m, 'secavend-gec']), [['\u06db', 'secavend-uc']]))
const VOWELLESS = new RegExp(`^[^${Object.keys(MARK).filter((m) => ![M.madda, M.circle, M.circleFilled, M.noonKasra].includes(m)).join('')}]*$`)
const YA = 'یىي'
const IZHAR = 'اءأؤئحخعغه'
// Mahreci aynı ya da yakın harfler: sakin olan sonrakine katılabilir.
const NEAR = ['تدط', 'ثذظ', 'مب', 'لر', 'قك']
const near = (a, b) => a === b || NEAR.some((g) => g.includes(a) && g.includes(b))

/** Hurûf-ı mukattaa ile başlayan sureler. */
export const MUKATTAA = [2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68]
export const isMukattaaRef = (s, v, w) => (w === 1 && v === 1 && MUKATTAA.includes(s)) || (s === 42 && v === 2 && w === 1)

/** Paketteki ayetin w. kelimesinin istediği bilgiler (w 1'den başlar). */
export function needs(pack, corpus, s, v, w) {
  const units = pack.verses[`${s}:${v}`]
  const text = units[w - 1].trim()
  const segments = corpus.get(`${s}:${v}`)[w - 1].segments
  const out = new Set()
  const add = (x) => out.add(x)
  const final = w === units.length
  const starts = w === 1 || /\s$/.test(units[w - 2])
  const ends = w === units.length || /\s$/.test(units[w - 1])
  if (!starts || !ends || /\s/.test(text)) add('!bitisik')
  if (isMukattaaRef(s, v, w)) return out.add('mukattaa')

  const cl = clusters(text)
  const bare = (c) => c && VOWELLESS.test(c[1])
  const has = (c, m) => Boolean(c?.[1].includes(m))
  // Kaynak tek işareti ve ayet içini anlatır; çift işaret ve ayet sonu örnek olmaz.
  const stops = [...text].filter((c) => STOP[c])
  if (stops.length && (final || stops.filter((c) => c !== '\u06db').length > 1)) add('!durak')
  const lafza = segments.some(([, , f]) => f.some((x) => x.startsWith('LEM:\u0627\u0644\u0644\u0651\u064e\u0647')))
  const article = segments.some(([, , f]) => f.includes('DET'))
  if (lafza) add('lafzatullah')
  if (/\u200c|\u0640(?!\p{M}*\u0654)/u.test(text)) add('!cizim')

  cl.forEach(([ch, marks], k) => {
    const prev = cl[k - 1]
    const next = cl[k + 1]
    for (const m of marks) if (STOP[m]) add(STOP[m])
    if (/[\u06dc\u06e3\u06ea-\u06ed]/.test(marks)) add('nadir')
    for (const m of marks) if (MARK[m]) add(MARK[m])
    if ('ءأؤئ'.includes(ch) || has(cl[k], M.hamzaAbove) || (ch === 'ا' && has(cl[k], M.sukun))) add('hemze')
    else if (ch === 'ة') add('yuvarlak-te')
    else if (ch !== M.tatweel) add(`harf-${YA.includes(ch) ? 'ی' : ch}`)
    if (ch === 'ل' && next?.[0] === 'ا') add('lam-elif')

    if (ch === 'ن' && has(cl[k], M.sukun) && next && !IZHAR.includes(next[0])) add('!nun')
    if (ch === 'م' && has(cl[k], M.sukun) && next?.[0] === 'ب') add('!mim')
    if (has(cl[k], M.sukun) && next && ch !== 'ن' && ch !== 'م' && near(ch, next[0])) add('!idgam')
    if (k === 0 && has(cl[k], M.noonKasra)) add('!son') // 104:2: önceki ayete bağlı
    if (ch === 'ر' && has(cl[k], M.sukun)) {
      add('ra-sakin')
      // Önündeki esre geçiciyse ya da arkasında kalın harf varsa kural değişir.
      if (has(prev, M.kasra) && (k === 1 || 'خصضطظغق'.includes(next?.[0]))) add('!ra')
      if (!prev || bare(prev) || has(prev, M.sukun)) add('!ra')
    }
    if (!bare(cl[k])) return
    if (lafza && ch === 'ل') return

    if (ch === 'ا') {
      const maddah = [prev, cl[k], next].some((c) => has(c, M.madda))
      if (k === 0) add('vasil')
      else if (has(prev, M.fathatan)) {
        if (prev[0] === 'ء' || has(prev, M.hamzaAbove)) add('!hemze-elif') // kaynak: hemzede elif desteği olmaz
        return
      }      else if (next && !maddah && (has(next, M.sukun) || has(next, M.shadda) || (next[0] === 'ل' && bare(next)))) add('vasil')
      else if (has(prev, M.fatha) || has(prev, M.dagger)) add('med-elif')
      else if (!next) add('okunmayan-elif')
      else add('!diger')
    } else if (ch === 'و') {
      if (has(prev, M.damma)) add('med-vav')
      else if (has(prev, M.dagger)) add('vav-elif')
      else if (has(prev, M.circle) || has(cl[k], M.circle)) add('kasr')
      else add('!diger')
    } else if (YA.includes(ch)) {
      if (has(prev, M.kasra) || has(prev, M.subscriptAlef)) add('med-ya')
      else if (has(prev, M.dagger)) add('ya-elif')
      else if (has(prev, M.fathatan)) add('!ye-tenvin') // geçerken uzamaz; kaynak anlatmaz
      else add('!diger')
    } else if (ch === 'ل' && article && has(next, M.shadda)) add('el-semsi')
    else add('!diger')
  })
  if (article && !lafza) {
    // 81:17:1 gibi yerlerde takının lâmı ile kelimeninki tek şeddeli lâm yazılır.
    const lam = cl.find(([ch]) => ch === 'ل')
    if (/^[وف]?لل/.test(text.replace(/\P{L}/gu, ''))) add('!lil') // elifi yazılmaz; kaynak anlatmaz
    if (has(lam, M.shadda)) add('el-semsi').add('!tek-lam')
    if (!out.has('el-semsi')) add('el-kameri')
  }

  // Kelimenin sonu: komşu kelime ya da duruş okunuşu değiştirir mi?
  const last = cl.at(-1)
  const [end, endMarks] = last
  const pronoun = segments.at(-1)[2]
  if (end === 'ه') {
    if (pronoun.includes('PRON') && pronoun.includes('3MS')) add('zamir')
    else if (!lafza) add('!he')
  }
  const tail = end === 'ا' && has(cl.at(-2), M.fathatan) ? cl.at(-2) : last
  const tenvin = [M.fathatan, M.kasratan, M.dammatan].some((m) => tail[1].includes(m) || (YA.includes(end) && has(cl.at(-2), m)))
  if (final) {
    if (!endMarks.includes(M.sukun)) add('vakf')
    // Çekerle biten kelimede durmayı kaynak ayrıca anlatmaz.
    if (has(last, M.subscriptAlef) || has(last, M.dagger)) add('!vakf')
    return out
  }
  const [after, afterMarks] = clusters(units[w].trim())[0]
  const wasl = after === 'ا' && VOWELLESS.test(afterMarks)
  if (tenvin || (end === 'ن' && has(last, M.sukun))) {
    if (wasl ? tenvin && !out.has('tenvin-gecis') : !IZHAR.includes(after)) add('!son')
  } else if (has(last, M.sukun)) {
    if (near(end, after)) add('!son')
  } else if (wasl && (bare(last) || has(last, M.dagger) || has(last, M.subscriptAlef) || out.has('zamir'))) add('!son')
  return out
}
