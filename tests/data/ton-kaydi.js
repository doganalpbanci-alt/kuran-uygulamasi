/**
 * Hoca kaydının yerine geçen uydurma kayıt: her "ses" ayrı frekansta bir ton.
 * Konuşma değildir; hangi sesin nerede olduğu frekansından anlaşılır.
 */
export const RATE = 8000
/** Ses kimliği: satır ve sütun (0 numara, 1 ad, 2 üstün, 3 esre, 4 ötre). */
export const toneOf = (row, column) => 300 + ((row - 1) * 5 + column) * 12
const LENGTH = [700, 600, 280, 300, 260]

/** Tekrarlanabilir rastgele sayı. */
export function random(seed) {
  let h = seed + 1
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9
    h ^= h >>> 13
    return (h >>> 0) / 4294967296
  }
}

/** Bozulmamış kaydın planı: { f: frekans, ms, gap: ardından gelen sessizlik } */
export const plan = ({ gap = 2000, rowGap = gap, vary = 0, seed = 1 } = {}) => {
  const rnd = random(seed)
  const list = []
  for (let row = 1; row <= 28; row++) {
    for (let c = 0; c < 5; c++) {
      const shift = 1 + (rnd() - 0.5) * 2 * vary
      list.push({
        f: toneOf(row, c), row, c, ms: Math.round(LENGTH[c] * shift),
        gap: Math.round((c === 4 ? rowGap : gap) * (1 + (rnd() - 0.5) * 2 * vary)),
      })
    }
  }
  return list
}

/** Planı sese çevirir. `noise`: arka plan gürültüsünün genliği. */
export function render(list, { noise = 0.002, lead = 800, seed = 7 } = {}) {
  const rnd = random(seed)
  const size = (ms) => Math.round((ms * RATE) / 1000)
  const total = size(lead) + list.reduce((n, x) => n + size(x.ms) + size(x.gap), 0)
  const out = new Float32Array(total)
  for (let i = 0; i < total; i++) out[i] = (rnd() - 0.5) * 2 * noise
  let at = size(lead)
  for (const x of list) {
    const n = size(x.ms)
    for (let i = 0; i < n; i++) {
      // İki sözlü numaraların ("yirmi … yedi") ortasında 160 ms sessizlik vardır.
      if (x.c === 0 && x.row > 10 && x.row !== 20 && Math.abs(i - n / 2) < size(80)) continue
      const edge = Math.min(1, i / size(15), (n - i) / size(40))
      out[at + i] += (x.hiss ? (rnd() - 0.5) * 2 : Math.sin((2 * Math.PI * x.f * i) / RATE)) * edge * (x.amp ?? 0.3)
    }
    at += n + size(x.gap)
  }
  return out
}

/** Sıfırdan geçişlerden ölçülen frekans; 12 Hz'lik basamağa yuvarlanır. */
function frequency(part, peak, rate) {
  let sign = 0
  let first = -1
  let last = 0
  let n = 0
  for (let i = 0; i < part.length; i++) {
    const next = part[i] > peak * 0.2 ? 1 : part[i] < -peak * 0.2 ? -1 : 0
    if (!next || next === sign) continue
    if (sign) {
      if (first < 0) first = i
      else n++
      last = i
    }
    sign = next
  }
  return n ? Math.round(((n / 2) * rate) / (last - first) / 12) * 12 : 0
}

/**
 * Parçadaki ton (Hz): kesilen sesin gerçekte hangisi olduğu buradan ölçülür.
 * Başı ile sonu aynı ton değilse (birleşmiş iki ses) -1.
 */
export function pitch(samples, rate = RATE) {
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  const loud = (x) => Math.abs(x) > peak * 0.5
  const from = samples.findIndex(loud)
  const to = samples.findLastIndex(loud)
  const size = Math.round(rate * 0.1)
  const head = frequency(samples.subarray(from, from + size), peak, rate)
  return frequency(samples.subarray(to - size, to), peak, rate) === head ? head : -1
}
