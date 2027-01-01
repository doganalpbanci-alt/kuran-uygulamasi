// Açık basamaklardaki ders kelimelerinin (okuma ve kural örnekleri) kâri kaydındaki başını ve sonunu ses enerjisiyle denetler;
// ayrıca sınırları öbür kârilerle karşılaştırır.
//
//   node scripts/check-word-audio.mjs [--yaz] [--kelime=1:1:1,1:1:2]
//
// Ayet kayıtları .cache/kari/'ye indirilir (1 ve 2. basamak için ~1,5 GB); depoya konmaz. ffmpeg gerekir.
// --yaz: denetlenen kelimeleri ve şüpheli kesimlerini src/data/kelime-ses.json'a yazar; ders şüpheliyi çalmaz.
// --kelime: yalnızca verilen adresler; --yaz ile listeye eklenir (bütün müfredat ~15 dk sürer).
// Ölçütler ve sınırları: docs/MUFREDAT.md → Sesler.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { openCurriculum } from '../src/lib/learn/curriculum.js'

const run = promisify(execFile)
const root = new URL('../', import.meta.url)
const json = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'))
const cache = new URL('.cache/kari/', root)
await mkdir(cache, { recursive: true })

const RATE = 16000
const FRAME = 10 // ms
const pad = (n) => String(n).padStart(3, '0')
const { items } = openCurriculum(await json('src/data/mufredat.json'))
const { reciters } = await json('src/data/index.json')
const lessonRefs = items.flatMap((it) => it.examples ?? it.ref ?? [])
const only = process.argv.find((a) => a.startsWith('--kelime='))?.slice(9).split(',')
const words = (only ?? lessonRefs).map((ref) => ref.split(':').map(Number))

/** Ayet kaydının yereldeki yolu; yoksa indirilir. Yarım inen dosya kalmasın diye önce geçici ada yazılır. */
async function download(reciter, surah, verse) {
  const path = fileURLToPath(new URL(`${reciter.id}-${pad(surah)}${pad(verse)}.mp3`, cache))
  for (let attempt = 1; !existsSync(path); attempt++) {
    try {
      const res = await fetch(`${reciter.audio_base}${pad(surah)}${pad(verse)}.mp3`)
      if (!res.ok) throw new Error(`${reciter.id} ${surah}:${verse}: ${res.status}`)
      await writeFile(`${path}.yarim`, Buffer.from(await res.arrayBuffer()))
      await rename(`${path}.yarim`, path)
    } catch (err) {
      if (attempt === 4) throw err
      await new Promise((done) => setTimeout(done, attempt * 2000))
    }
  }
  return path
}

/** Ayetin 10 ms'lik ses düzeyleri (dB) ve örnekleri. */
async function listen(reciter, surah, verse) {
  const path = await download(reciter, surah, verse)
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'],
    { encoding: 'buffer', maxBuffer: 1 << 28 })
  const pcm = new Int16Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~1)))
  const size = (RATE * FRAME) / 1000
  const level = Array.from({ length: Math.floor(pcm.length / size) }, (_, f) => {
    let sum = 0
    for (let i = f * size; i < (f + 1) * size; i++) sum += (pcm[i] / 32768) ** 2
    return 10 * Math.log10(sum / size + 1e-10)
  })
  return { level, pcm }
}

const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))]
const median = (list) => quantile(list, 0.5)

const EDGE = 60 // ms: sınırın iki yanında aranan sessizleşme
const MIN_DROP = 6 // dB: sınırda ses, kelimenin en yüksek düzeyinin en az bu kadar altına inmeli
const MAX_OFF = Number(process.argv.find((a) => a.startsWith('--fark='))?.slice(7) ?? 150) // ms: öbür kârilere göre kayma

// --- Kârileri karşılaştırma: aynı ayetin iki okunuşu ses benzerliğiyle hizalanır (DTW);
// bir kârinin sınırı, öbürlerinin sınırlarının düştüğü yerden uzaksa zaman yanlıştır.
const HOP = 20 // ms
const SIZE = 512
const BANDS = 20
const COEFFS = 12
const mel = (f) => 1127 * Math.log(1 + f / 700)
const filters = Array.from({ length: BANDS }, (_, b) => {
  const step = (mel(6000) - mel(100)) / (BANDS + 1)
  const center = mel(100) + (b + 1) * step
  return Array.from({ length: SIZE / 2 }, (_, k) => Math.max(0, 1 - Math.abs(mel((k * RATE) / SIZE) - center) / step))
})

function spectrum(re) {
  const im = new Float64Array(SIZE)
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) [re[i], re[j]] = [re[j], re[i]]
  }
  for (let len = 2; len <= SIZE; len <<= 1) {
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos((-2 * Math.PI * k) / len)
      const d = Math.sin((-2 * Math.PI * k) / len)
      for (let i = k; i < SIZE; i += len) {
        const j = i + len / 2
        const x = re[j] * c - im[j] * d
        const y = re[j] * d + im[j] * c
        re[j] = re[i] - x
        im[j] = im[i] - y
        re[i] += x
        im[i] += y
      }
    }
  }
  return Float64Array.from({ length: SIZE / 2 }, (_, k) => re[k] ** 2 + im[k] ** 2)
}

/** Sesin tınısı: 20 ms'de bir 12 mel-kepstral katsayı, kayda göre ölçeklenmiş. */
function features(pcm) {
  const hop = (RATE * HOP) / 1000
  const n = Math.max(1, Math.floor((pcm.length - SIZE) / hop))
  const out = new Float32Array(n * COEFFS)
  for (let f = 0; f < n; f++) {
    const power = spectrum(Float64Array.from({ length: SIZE }, (_, i) => pcm[f * hop + i] * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / SIZE))))
    const bands = filters.map((w) => Math.log(w.reduce((sum, x, k) => (x ? sum + x * power[k] : sum), 1)))
    for (let c = 0; c < COEFFS; c++) out[f * COEFFS + c] = bands.reduce((sum, x, b) => sum + x * Math.cos((Math.PI * (c + 1) * (b + 0.5)) / BANDS), 0)
  }
  for (let c = 0; c < COEFFS; c++) {
    let mean = 0
    let square = 0
    for (let f = 0; f < n; f++) { mean += out[f * COEFFS + c] / n; square += out[f * COEFFS + c] ** 2 / n }
    const spread = Math.sqrt(square - mean ** 2) || 1
    for (let f = 0; f < n; f++) out[f * COEFFS + c] = (out[f * COEFFS + c] - mean) / spread
  }
  return out
}

/** a'daki zamanların b'deki karşılıkları (ms). */
function align(a, b, times) {
  const [n, m] = [a.length / COEFFS, b.length / COEFFS]
  const from = new Uint8Array(n * m)
  let previous = new Float32Array(m).fill(Infinity)
  for (let i = 0; i < n; i++) {
    const row = new Float32Array(m)
    for (let j = 0; j < m; j++) {
      let d = 0
      for (let c = 0; c < COEFFS; c++) d += (a[i * COEFFS + c] - b[j * COEFFS + c]) ** 2
      const up = previous[j]
      const left = j ? row[j - 1] : Infinity
      const both = j ? previous[j - 1] : i ? Infinity : 0
      const best = Math.min(up, left, both)
      from[i * m + j] = best === both ? 0 : best === up ? 1 : 2
      row[j] = (i || j ? best : 0) + Math.sqrt(d)
    }
    previous = row
  }
  const first = new Int32Array(n)
  const last = new Int32Array(n).fill(-1)
  for (let i = n - 1, j = m - 1; i >= 0 && j >= 0;) {
    first[i] = j
    if (last[i] < 0) last[i] = j
    const step = from[i * m + j]
    if (step !== 2) i--
    if (step !== 1) j--
  }
  return times.map((ms) => {
    const i = Math.min(n - 1, Math.round(ms / HOP))
    return ((first[i] + last[i]) / 2) * HOP
  })
}

/** Kelimenin kesiminde kuşkulu olanlar: "baş", "son". Düzeyler kelimenin en yükseğine göredir. */
function edges(level, start, end) {
  const at = (ms) => Math.min(level.length - 1, Math.max(0, Math.round(ms / FRAME)))
  const peak = quantile(level.slice(at(start), at(end) + 1), 0.95)
  const loud = (ms) => Math.min(...level.slice(at(ms - EDGE), at(ms + EDGE) + 1)) - peak > -MIN_DROP
  return [loud(start) && 'baş', loud(end) && 'son'].filter(Boolean)
}

// --kay=200: denetimin gücünü sınar; denetlenen kesimin zamanı bilerek kaydırılır.
const shift = Number(process.argv.find((a) => a.startsWith('--kay='))?.slice(6) ?? 0)

async function check([surah, number, word]) {
  const { verses } = await json(`public/data/surah-${surah}.json`)
  const { timings } = verses.find((v) => v.verse_number === number)
  const clips = []
  for (const reciter of reciters) {
    const [start, end] = (timings?.[reciter.id] ?? []).slice((word - 1) * 2, word * 2)
    if (!(start >= 0 && end > start)) continue
    const { level, pcm } = await listen(reciter, surah, number)
    clips.push({ reciter: reciter.id, start, end, level, sound: features(pcm) })
  }
  return clips.map((clip) => {
    const [start, end] = [clip.start + shift, clip.end + shift]
    const others = clips.filter((c) => c !== clip).map((c) => align(c.sound, clip.sound, [c.start, c.end]))
    const off = [start, end].map((ms, i) => Math.round(Math.abs(median(others.map((o) => o[i])) - ms)))
    return {
      ref: `${surah}:${number}:${word}`, reciter: clip.reciter, off,
      doubts: [...edges(clip.level, start, end), ...(Math.max(...off) > MAX_OFF ? ['kayma'] : [])],
    }
  })
}

// Hesap uzundur: kelimeler işlemciler arasında paylaştırılır.
let rows
if (isMainThread) {
  const verses = [...new Set(words.map(([s, v]) => `${s}:${v}`))].flatMap((key) => reciters.map((r) => [r, ...key.split(':').map(Number)]))
  const fetchNext = async () => { while (verses.length) await download(...verses.pop()) }
  await Promise.all(Array.from({ length: 8 }, fetchNext))
  const parts = Array.from({ length: availableParallelism() }, (_, i) => i)
  rows = (await Promise.all(parts.map((part) => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { part, of: parts.length }, argv: process.argv.slice(2) })
    worker.once('message', done)
    worker.once('error', fail)
  })))).flat()
} else {
  const mine = []
  for (const [i, word] of words.entries()) if (i % workerData.of === workerData.part) mine.push(...await check(word))
  parentPort.postMessage(mine)
  process.exit()
}

const byRef = Map.groupBy(rows, (r) => r.ref)
const doubtful = rows.filter((r) => r.doubts.length)
const count = (name) => doubtful.filter((r) => r.doubts.includes(name)).length
console.log(`Denetlenen kesim: ${rows.length} (${byRef.size} kelime, ${reciters.length} kâri). Şüpheli: ${doubtful.length} (baş ${count('baş')}, son ${count('son')}, kayma ${count('kayma')})`)
for (const r of reciters) {
  const mine = rows.filter((x) => x.reciter === r.id)
  console.log(`  ${r.name}${r.style ? ` (${r.style})` : ''}: ${mine.filter((x) => x.doubts.length).length} / ${mine.length}`)
}
const offs = rows.flatMap((r) => r.off)
console.log(`Öbür kârilere göre kayma: ortanca ${median(offs)} ms, %90 ${quantile(offs, 0.9)} ms`)
const order = words.map((w) => w.join(':'))
const safe = (ref) => (byRef.get(ref) ?? []).filter((r) => !r.doubts.length).length
console.log(`Güvenilir kesimi en az olan kelimeler: ${[...order].sort((a, b) => safe(a) - safe(b)).slice(0, 6).map((r) => `${r} (${safe(r)})`).join(', ')}`)
if (only) for (const ref of order) console.log(`  ${ref}: ${safe(ref)} güvenilir kesim`)
console.log(`Hiç güvenilir kesimi olmayan: ${order.filter((r) => !safe(r)).join(', ') || 'yok'}`)
if (process.argv.includes('--yaz') && !shift) {
  const old = only ? (await json('src/data/kelime-ses.json')).doubtful : {}
  const fresh = Object.fromEntries(order.map((ref) => [ref, (byRef.get(ref) ?? []).filter((r) => r.doubts.length).map((r) => r.reciter).sort((a, b) => a - b)]))
  const list = Object.fromEntries(lessonRefs.map((ref) => [ref, fresh[ref] ?? old[ref]]).filter(([, l]) => l))
  const head = { format: 1, note: 'scripts/check-word-audio.mjs üretir: denetlenen kelime → kesimi şüpheli kâri numaraları. Ders bu kesimleri ve listede olmayan kelimeyi çalmaz.' }
  await writeFile(new URL('src/data/kelime-ses.json', root), `${JSON.stringify(head).slice(0, -1)},\n"doubtful": {\n${Object.entries(list).map(([k, l]) => `  ${JSON.stringify(k)}: ${JSON.stringify(l)}`).join(',\n')}\n}}\n`)
}
