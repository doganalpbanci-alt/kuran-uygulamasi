import { phonemes } from './arabic.mjs'

const MUQATTAA_LONG = new Set(['ح', 'ي', 'ط', 'ه', 'ر'])

/** Metni okunuşa çevirir; ٱ'yı önündeki sese ve sonrakine not olarak düşer. */
export function reading(text, script) {
  const out = []
  let wasl = null
  for (const p of phonemes(text, script)) {
    if (p.c === 'ٱ') {
      wasl = p
      if (out.length) out.at(-1).beforeWasl = true
      continue
    }
    if (wasl) { p.wasl = wasl.at; wasl = null }
    out.push(p)
  }
  return out
}

/**
 * Kuralla açıklanan yazım farkları. Her kural yalnızca iki metnin kendi
 * işaretlerine bakar; koşulu sağlanmayan fark açıklanmamış sayılır.
 */
export const RULES = {
  VASIL_ELIFI: 'Medine metni vasıl elifini ٱ ile ayırır; Türkiye metninde aynı elif işaretsizdir.',
  VASIL_BASI: 'Ayet başında ya da durak işaretinden sonra Türkiye metni baştaki elife hareke yazar; Medine metni ٱ bırakır.',
  VASIL_ONCESI: 'Uzatma harfi ٱ önünde: Medine metni harfi yazar, Türkiye metni yazmaz.',
  DURAK_SUKUN: 'Durak işaretli kelimenin sonunda Türkiye metni cezim, Medine metni ٱ ile birleşen ötre yazar.',
  ZAMIR: 'Medine metni zamir hâ\'sından sonra küçük vav/yâ yazar; Türkiye metni yazmaz.',
  IDGAM: 'Medine metni cezimli harften ya da tenvinden sonraki harfe birleşme şeddesi koyar; Türkiye metni koymaz.',
  AYET_BASI_IDGAM: 'Aynı birleşme şeddesi, önceki ayetin son harfi nedeniyle ayetin ilk harfinde.',
  LAFZATULLAH: 'Türkiye metni Allah lafzında küçük elif yazar; Medine metni yazmaz.',
  HURUF: 'Sure başındaki kesik harfler: Türkiye metni iki sesli harf adlarına küçük elif koyar; Medine metni koymaz.',
}

/**
 * İki sesin farkını adlandırır: null = aynı, "KOD" = kuralla açıklanan yazım
 * farkı, undefined = açıklanamayan fark. A: Türkiye, B: Medine dizisi.
 */
export function soundDiff(A, i, B, j, muqattaa) {
  const a = A[i]
  const b = B[j]
  if (a.c !== b.c) return undefined
  // Kesik harfler ayetin ilk kelimesidir; iki sesli harf adında küçük elif aranır.
  if (muqattaa && !b.v && B.slice(1, j + 1).every((x) => !x.first)) {
    if (!MUQATTAA_LONG.has(a.c)) return a.v || a.s ? undefined : null
    return a.v === 'a' && a.l && !a.s ? 'HURUF' : undefined
  }
  const codes = []
  if (a.v !== b.v) {
    if (a.c === 'م' && !a.v && a.q && a.pause && b.v === 'u' && !b.l && b.beforeWasl) codes.push('DURAK_SUKUN')
    else return undefined
  }
  if (a.l !== b.l) {
    if (a.l && a.alef != null && b.beforeWasl) codes.push('VASIL_ELIFI')
    else if (!a.l && b.l && b.beforeWasl) codes.push('VASIL_ONCESI')
    else if (!a.l && b.c === 'ه' && b.v !== 'a' && b.sila) codes.push('ZAMIR')
    else if (a.l && a.c === 'ل' && a.s && a.v === 'a' && A[i - 1]?.c === 'ل' && !A[i - 1].s
      && A[i + 1]?.c === 'ه' && B[j + 1]?.c === 'ه') codes.push('LAFZATULLAH')
    else return undefined
  }
  if (a.s !== b.s) {
    const p = B[j - 1]
    if (a.s) return undefined
    if (j === 0 && b.wasl == null) codes.push('AYET_BASI_IDGAM')
    else if (p && (!p.v || p.v.endsWith('N'))) codes.push('IDGAM')
    else return undefined
  }
  return codes.length ? codes.join('+') : null
}

/** En az farklı eşleme: [a|null, b|null, kod] dizisi. */
export function alignReadings(A, B, muqattaa = false) {
  const n = A.length
  const m = B.length
  const w = m + 1
  const cost = new Uint16Array((n + 1) * w)
  const pair = (i, j) => {
    const d = soundDiff(A, i, B, j, muqattaa)
    return d === null ? 0 : d ? 1 : A[i].c === B[j].c ? 6 : 14
  }
  const GAP = 8
  // Türkiye metninde yazılıp Medine metninde ٱ olarak kalan baş elifi.
  const leading = (i, j) =>
    i < n && j < m && A[i].c === 'ء' && A[i].first && A[i].v && !A[i].l && B[j].wasl != null &&
    (i === 0 || A[i - 1].pause) ? 1 : 0
  for (let i = n; i >= 0; i--) {
    for (let j = m; j >= 0; j--) {
      if (i === n && j === m) continue
      let best = Infinity
      if (i < n && j < m) best = pair(i, j) + cost[(i + 1) * w + j + 1]
      if (i < n) best = Math.min(best, (leading(i, j) || GAP) + cost[(i + 1) * w + j])
      if (j < m) best = Math.min(best, GAP + cost[i * w + j + 1])
      cost[i * w + j] = best
    }
  }
  const out = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    const c = cost[i * w + j]
    if (i < n && j < m && c === pair(i, j) + cost[(i + 1) * w + j + 1]) {
      out.push([A[i], B[j], soundDiff(A, i, B, j, muqattaa)])
      i++
      j++
    } else if (i < n && c === (leading(i, j) || GAP) + cost[(i + 1) * w + j]) {
      out.push([A[i], null, leading(i, j) ? 'VASIL_BASI' : undefined])
      i++
    }
    else out.push([null, B[j++], undefined])
  }
  return out
}
