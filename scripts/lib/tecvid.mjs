/**
 * İlk 11 surede (Fâtiha, Fîl–Nâs) tecvid gerektiren yerler. Harf kümeleri Diyanet, Tecvidli Elifbâ s. 34-39'dandır.
 * Her ayetin sonunda durulduğu, ayet içinde durulmadığı varsayılır. docs/ILK-11-SURE-TECVID.md (list-tecvid.mjs)
 * ile ekrandaki işaretler (src/data/ilk-sureler.json) aynı hesaptan gelir.
 */
import { reading } from './compare.mjs'
import { needs } from './okuma.mjs'

export const SURAHS = [1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]
const GROUPS = { 'idğam mütecaniseyn': ['تدط', 'ثذظ', 'مب'], 'idğam mütekâribeyn': ['لر', 'قك'] }

export const KINDS = [
  ['ihfâ', 35, 'sakin nun ya da tenvin + on beş ihfâ harfinden biri'],
  ['iklâb', 36, 'sakin nun ya da tenvin + be'],
  ['idğam me‘al gunne', 36, 'sakin nun ya da tenvin + ye, mim, nun, vav'],
  ['idğam bilâ gunne', 36, 'sakin nun ya da tenvin + lâm, ra'],
  ['izhar', 35, 'sakin nun ya da tenvin + boğaz harfi'],
  ['idğam misleyn', 36, 'aynı iki harf: ilki cezimli, ikincisi harekeli'],
  ['idğam mütecaniseyn', 37, 'mahreci aynı iki harf'],
  ['idğam mütekâribeyn', 37, 'mahreci ve sıfatı yakın iki harf'],
  ['dudak ihfâsı', 38, 'sakin mim + be'],
  ['idğam şemsiyye', 37, 'elif lâm takısı + şemsî harf'],
  ['izhâr kameriyye', 38, 'elif lâm takısı + kamerî harf'],
  ['kalkale', 39, 'cezimli ya da durunca cezimli olan kaf, tı, be, cim, dal'],
  ['medd-i muttasıl', 34, 'uzatma ve hemze aynı kelimede'],
  ['medd-i munfasıl', 34, 'uzatma kelime sonunda, hemze sonraki kelimenin başında'],
  ['medd-i lâzım', 35, 'uzatmadan sonra kalıcı sükûn'],
  ['medd-i ârız', 35, 'uzatmadan sonra, durunca oluşan sükûn'],
  ['medd-i lîn', 35, 'üstünden sonra sakin vav ya da ye, ardından sükûn'],
  ['Allah lafzı, kalın', 28, 'önceki ses üstün ya da ötre'],
  ['Allah lafzı, ince', 28, 'önceki ses esre'],
  ['zamir, uzatılır', 27, 'önceki harf harekeli'],
  ['zamir, uzatılmaz', 27, 'önceki harf sakin'],
  ['tenvinden sonra geçiş', 30, 'küçük nun'],
]
/** { found: tür → adresler, signs: med işareti sayısı, places: [{ verse, kind, from: [kelime, harf], to }] }; kelime 1'den, harf 0'dan başlar. */
export function findPlaces(pack, corpus) {
  const found = new Map(KINDS.map(([k]) => [k, []]))
  let signs = 0
  const places = []

  for (const s of SURAHS) {
    for (let v = 1; pack.verses[`${s}:${v}`]; v++) {
      const units = pack.verses[`${s}:${v}`]
      signs += (units.join('').match(/\u0653/g) ?? []).length
      const wordAt = [] // her harfin kelimesi
      const letterAt = [] // her harfin kelimedeki sırası; boşluk sayılmaz
      units.forEach((u, w) => {
        let n = 0
        for (const c of u) if (!/\p{M}/u.test(c)) { wordAt.push(w + 1); letterAt.push(c === ' ' ? null : n++) }
      })
      const p = reading(units.join(''), 'tr').filter((x) => x.c !== 'ٱ')
      const at = (x) => wordAt[x.at]
      const add = (kind, w1, l1, w2, l2) => {
        found.get(kind).push(w1 === w2 ? `${s}:${v}:${w1}` : `${s}:${v}:${w1}-${w2}`)
        places.push({ verse: `${s}:${v}`, kind, from: [w1, l1], to: [w2, l2] })
      }
      /** İşaretlenen bölüm x harfinden 'till' harfine kadardır; adres x ile y'nin kelimesidir. */
      const hit = (kind, x, y = x, till = y) => add(kind, at(x), letterAt[x.at], at(y), letterAt[(at(till) === at(y) ? till : y).at])

      p.forEach((x, i) => {
        const y = p[i + 1]
        const end = !y
        // Durunca son harf cezimli olur; iki üstün ise tek üstüne döner (s. 31), sükûn oluşmaz.
        const quiet = x.q || (end && !x.l && x.v !== 'aN')
        let merged = false
        if (y && (x.v.endsWith('N') || (x.c === 'ن' && x.q))) {
          // 104:2 gibi yerler: tenvin + vasıl elifi küçük nunla geçilir
          if (units[at(y) - 1].includes('\u08d9')) hit('tenvinden sonra geçiş', x, y)
          else if (y.c === 'ب') hit('iklâb', x, y)
          else if ('لر'.includes(y.c)) hit('idğam bilâ gunne', x, y)
          else if ('يمنو'.includes(y.c)) hit('idğam me‘al gunne', x, y)
          else if ('ءحخعغه'.includes(y.c)) hit('izhar', x, y)
          else if ('صذثجشقسكضظزتدطف'.includes(y.c)) hit('ihfâ', x, y)
          else throw new Error(`${s}:${v}: ${x.c} + ${y.c}`)
        } else if (y && x.q) {
          if (x.c === y.c && at(x) !== at(y)) hit('idğam misleyn', x, y)
          else if (x.c === 'م' && y.c === 'ب') hit('dudak ihfâsı', x, y)
          else for (const [kind, groups] of Object.entries(GROUPS)) if (x.c !== y.c && groups.some((g) => g.includes(x.c) && g.includes(y.c))) { hit(kind, x, y); merged = true }
        }
        if (quiet && !merged && 'قطبجد'.includes(x.c)) hit('kalkale', x)
        if (x.l && y) {
          if (y.c === 'ء') hit(at(x) === at(y) ? 'medd-i muttasıl' : 'medd-i munfasıl', x, y)
          else if (y.q || y.s) {
            // İşaretsiz olan, okunmayan elif ya da geçişte kısalan uzatmadır (MEB Hazırlık s. 68: işaret lâzımda bulunur).
            if (at(x) === at(y) && units[at(x) - 1].includes('\u0653')) hit('medd-i lâzım', x, y)
          }
          else if (i === p.length - 2 && y.v !== 'aN') hit('medd-i ârız', x, x, y)
        }
        if ('ويى'.includes(x.c) && x.q && p[i - 1]?.v === 'a' && i === p.length - 2) hit('medd-i lîn', x, x, p[i + 1])
      })
      units.forEach((u, w) => {
        const n = needs(pack, corpus, s, v, w + 1)
        const own = (kind, l1, l2) => add(kind, w + 1, l1, w + 1, l2)
        const letters = [...u].filter((c) => !/[\p{M} ]/u.test(c)).join('')
        const lam = letters.search(/(?<=ا)ل/u)
        if (n.has('el-semsi')) own('idğam şemsiyye', lam, lam + 1)
        if (n.has('el-kameri') && !n.has('!lil')) own('izhâr kameriyye', lam, lam + 1)
        if (n.has('lafzatullah')) {
          const first = p.findIndex((x) => at(x) === w + 1 && x.c === 'ل' && x.s)
          const before = p.slice(0, first).findLast((x) => x.v)
          hit(before?.v.startsWith('i') ? 'Allah lafzı, ince' : 'Allah lafzı, kalın', p[first])
        }
        if (n.has('zamir')) {
          const last = p.findLastIndex((x) => at(x) === w + 1)
          hit(p[last - 1].v && !p[last - 1].l ? 'zamir, uzatılır' : 'zamir, uzatılmaz', p[last])
        }
      })
    }
  }
  return { found, signs, places }
}
