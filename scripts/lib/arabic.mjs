/**
 * İki Kur'an yazımını (Türkiye ve Medine) ortak bir okunuş dizisine çevirir.
 *
 * Yazımlar aynı sesi farklı harf ve işaretle gösterir (الْعَالَمٖینَ / ٱلْعَٰلَمِينَ).
 * Harf harf karşılaştırma bu yüzden binlerce zararsız fark verir ve gerçek bir
 * hareke hatasını aralarında gizler. Burada iki metin de "ünsüz + şedde +
 * hareke + uzunluk" dizisine çevrilir; dizi aynıysa okunuş aynıdır.
 *
 * Yalnızca denetim için kullanılır: hiçbir metin bu dönüşümden üretilmez.
 */

const cp = (...codes) => String.fromCodePoint(...codes)

export const M = {
  fathatan: cp(0x64b), dammatan: cp(0x64c), kasratan: cp(0x64d),
  fatha: cp(0x64e), damma: cp(0x64f), kasra: cp(0x650),
  shadda: cp(0x651), sukun: cp(0x652), madda: cp(0x653), hamzaAbove: cp(0x654),
  subscriptAlef: cp(0x656), dagger: cp(0x670),
  smallWaw: cp(0x6e5), smallYeh: cp(0x6e6), smallHighYeh: cp(0x6e7), smallHighNoon: cp(0x6e8),
  silentMedina: cp(0x6df), silentInWasl: cp(0x6e0),
  circle: cp(0x8d1), circleFilled: cp(0x8d2), noonKasra: cp(0x8d9),
  tatweel: cp(0x640),
}

const MARK = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d0-\u08ff]/
const LETTER = /[\u0621-\u063a\u0641-\u064a\u0671\u06cc]/

/** Metni [taban harf, işaretler] çiftlerine böler. Boşluk taban " " olur. */
export function clusters(text) {
  const out = []
  for (const ch of text) {
    if (ch === '\u200c') continue // yalnızca harf birleşimini ayırır
    if (ch === M.smallWaw || ch === M.smallYeh || ch === M.smallHighYeh) out.push([ch, ''])
    else if (ch === M.smallHighNoon) out.push([ch, ''])
    else if (MARK.test(ch)) {
      if (!out.length) throw new Error('işaretle başlayan metin')
      out.at(-1)[1] += ch
    } else if (ch === ' ' || ch === M.tatweel || LETTER.test(ch)) out.push([ch, ''])
    else throw new Error(`tanınmayan karakter U+${ch.codePointAt(0).toString(16)}`)
  }
  return out
}

const VOWEL = {
  [M.fatha]: 'a', [M.kasra]: 'i', [M.damma]: 'u',
  [M.fathatan]: 'aN', [M.kasratan]: 'iN', [M.dammatan]: 'uN',
}
/** Secavend (durak) işaretleri. */
export const PAUSE = /[\u0615\u0617\u06d8-\u06db\u08d5-\u08d7\u08de]/
const SMALL = new Set([M.smallWaw, M.smallYeh, M.smallHighYeh, M.smallHighNoon])

/**
 * Okunuş dizisi: { c: ünsüz, s: şedde, v: hareke, l: uzun, at: kaynak konumu }.
 * `at`, metindeki küme sırasıdır; kelime sınırları bununla taşınır.
 *
 * script "tr" ya da "medina": aynı işaret iki yazımda farklı görev görebilir
 * (ör. حَیٰوةِ içindeki yâ okunur, هَدَىٰ içindeki okunmaz).
 */
export function phonemes(text, script) {
  const tr = script === 'tr'
  const cl = clusters(text)
  const out = []
  let wordStart = true
  const last = () => out.at(-1)
  const lengthen = () => { if (last() && !last().short) last().l = true }

  for (let i = 0; i < cl.length; i++) {
    const [ch, marks] = cl[i]
    if (ch === ' ') { wordStart = true; continue }
    const first = wordStart
    wordStart = false
    const has = (m) => marks.includes(m)
    const vowel = [...marks].map((m) => VOWEL[m]).find(Boolean) ?? ''
    const silent = has(M.silentMedina) || (!vowel && !has(M.shadda) && has(M.circle))
    const prev = last()
    if (prev && PAUSE.test(marks)) prev.pause = true
    const emit = (c) =>
      out.push({
        c, s: has(M.shadda), v: vowel || (has(M.dagger) ? 'a' : has(M.subscriptAlef) ? 'i' : ''),
        // Türkiye yazımı: içi dolu halka uzatır (دَاوُ࣒دُ), boş halka uzatmaz
        // (اُو࣑لُوا). Boş halkadan sonraki uzatma harfi okunmaz.
        l: has(M.dagger) || has(M.subscriptAlef) || has(M.circleFilled),
        short: has(M.circle), pause: PAUSE.test(marks), q: has(M.sukun), first, at: i,
      })

    if (ch === M.tatweel) {
      if (has(M.hamzaAbove)) emit('ء')
      else if (has(M.dagger)) lengthen()
      else if (has(M.shadda)) emit('ي') // 7:196: şeddeli yâ'nın dişi
      continue
    }
    if (SMALL.has(ch)) {
      if (ch === M.smallHighNoon) emit('ن')
      else if (cl[i][1] && vowel) emit(ch === M.smallWaw ? 'و' : 'ي')
      else if ((ch === M.smallWaw && prev?.v === 'u') || (ch !== M.smallWaw && prev?.v === 'i')) {
        lengthen()
        prev.sila = true
      }
      else emit(ch === M.smallWaw ? 'و' : 'ي')
      continue
    }
    if (ch === '\u0671') { out.push({ c: 'ٱ', s: false, v: '', l: false, first, at: i }); continue }
    if ('أإؤئء'.includes(ch)) { emit('ء'); continue }
    if (ch === 'ا') {
      if (has(M.hamzaAbove)) { emit('ء'); continue }
      if (silent || has(M.silentInWasl)) continue
      if (vowel === 'aN' && prev && !prev.v && !prev.q) { prev.v = 'aN'; continue }
      if (vowel || has(M.sukun) || has(M.subscriptAlef) || (has(M.dagger) && (tr || first || prev?.v !== 'a'))) { emit('ء'); continue }
      if (first) { out.push({ c: 'ٱ', s: false, v: '', l: false, first, at: i }); continue }
      if (prev?.v === 'a') {
        // فَالْ gibi yerlerde Türkiye yazımı vasıl elifini uzatmadan ayırmaz;
        // ayrım karşılaştırmada Medine yazımındaki ٱ ile yapılır.
        if (tr && !prev.l && !prev.short) { prev.l = true; prev.alef = i } else lengthen()
      }
      // قَالُوا sonundaki elif okunmaz; ذُوالْفَضْلِ içindeki, bitişik yazılmış
      // ikinci kelimenin vasıl elifidir.
      else if (cl[i + 1] && cl[i + 1][0] !== ' ' && !prev?.v.endsWith('N')) {
        out.push({ c: 'ٱ', s: false, v: '', l: false, first, at: i })
      }
      continue
    }
    const y = 'يىی'.includes(ch)
    if (y || ch === 'و') {
      const c = y ? 'ي' : 'و'
      if (has(M.hamzaAbove)) { emit('ء'); continue }
      if (silent) continue
      if (vowel || has(M.shadda) || has(M.sukun) || (tr && (has(M.dagger) || has(M.subscriptAlef)))) {
        emit(c)
        continue
      }
      if (has(M.dagger)) { lengthen(); continue }
      if (prev?.v === (y ? 'i' : 'u')) { lengthen(); continue }
      if (prev?.v === 'a' && y && !first) { lengthen(); continue }
      if (prev?.v === 'aN' || prev?.l) continue // تَقْوٰى, مُوسٰى, هُدًى
      emit(c)
      continue
    }
    if (silent) continue
    emit(ch)
  }
  return out
}

export const show = (p) => `${p.c}${p.s ? 'ّ' : ''}${p.v}${p.l ? ':' : ''}`
