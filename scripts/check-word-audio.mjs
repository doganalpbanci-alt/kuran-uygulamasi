// Derste ve sure ekranında çalınan kelimelerin kâri kaydındaki başını ve sonunu ses enerjisiyle denetler;
// ayrıca sınırları öbür kârilerle karşılaştırır.
//
//   node scripts/check-word-audio.mjs [--yaz] [--kelime=1:1:1,1:1:2-3] [--aday=dosya.json] [--yenile] [--kay=ms]
//
// Denetlenenler: açık basamakların kelimeleri, 11 surenin bütün kelimeleri ve tecvid yerleri. İki kelimelik bölüm
// "s:a:k-m" ile yazılır; okunmayan elif gibi komşusuyla okunan kelimelerde bütün bölüm denetlenir (metin paketi gerekir).
// Ayet kayıtları .cache/kari/'ye indirilir (~4 GB); depoya konmaz. ffmpeg gerekir. Sonuçlar .cache/kari-sonuc.json'da
// birikir, yalnızca yeni kelimeler hesaplanır; --yenile hepsini baştan hesaplar.
// --yaz: şüpheli kesimleri src/data/kelime-ses.json'a, 11 surenin kelime takibini src/data/sure-ses.json'a yazar.
// --aday: müfredata henüz girmemiş kelimelerin listesi ([adres]); yalnızca onlar denetlenir.
// Ölçütler ve sınırları: docs/MUFREDAT.md → Sesler.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { openCurriculum } from '../src/lib/learn/curriculum.js'
import { spanOf } from '../src/lib/learn/rules.js'
import { readPack } from './lib/okuma-verisi.mjs'

const run = promisify(execFile)
const root = new URL('../', import.meta.url)
const json = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'))
const cache = new URL('.cache/kari/', root)
await mkdir(cache, { recursive: true })

const RATE = 16000
const FRAME = 10 // ms
const pad = (n) => String(n).padStart(3, '0')
const { reciters } = await json('src/data/index.json')
const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const SURAHS = [1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]
const parse = (key) => {
  const [surah, verse, words] = key.split(':')
  const [from, to = from] = words.split('-').map(Number)
  return { key, surah: Number(surah), verse: Number(verse), from, to }
}

/** Derste ve sure ekranında çalınan bütün bölümler. */
async function lessonKeys() {
  const pack = readPack()
  const { items } = openCurriculum(await json('src/data/mufredat.json'))
  const keys = items.flatMap((it) => [...(it.examples ?? []), ...(it.contrast ?? []), ...(it.ref ? [it.ref] : [])].map((ref) => spanOf(it, ref, pack)?.clip ?? ref))
  const surahs = await json('src/data/ilk-sureler.json').catch(() => ({ verses: {} }))
  for (const s of SURAHS) for (let v = 1; pack.verses[`${s}:${v}`]; v++) pack.verses[`${s}:${v}`].forEach((_, i) => keys.push(`${s}:${v}:${i + 1}`))
  for (const [verse, { places }] of Object.entries(surahs.verses)) for (const [, from, , to] of places) if (from !== to) keys.push(`${verse}:${from}-${to}`)
  return [...new Set(keys)]
}
const candidates = option('aday')
const only = option('kelime')?.split(',') ?? (candidates && JSON.parse(await readFile(candidates, 'utf8')))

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
const MAX_OFF = Number(option('fark') ?? 150) // ms: öbür kârilere göre kayma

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
const shift = Number(option('kay') ?? 0)
const QUIET = 30 // dB: ayetin yüksek düzeyinin bu kadar altı sessizliktir
const PAUSE = 250 // ms: bundan uzun sessizlik duruştur
const TAIL = 250 // ms: kelimenin kesiminden sonra bu kadar ses kalmışsa sonu kesilmiştir
const EXTRA = 400 // ms: iki kelimenin zamanı arasında bundan uzun ses kalmışsa bir şey atlanmıştır

/** [from, to) ms arasındaki en uzun sessizlik ve toplam ses (ms). */
function quietAndLoud(level, from, to) {
  const floor = quantile(level, 0.95) - QUIET
  let run = 0
  let longest = 0
  let loud = 0
  for (let f = Math.max(0, Math.round(from / FRAME)); f < Math.min(level.length, Math.round(to / FRAME)); f++) {
    if (level[f] < floor) longest = Math.max(longest, ++run * FRAME)
    else { run = 0; loud += FRAME }
  }
  return { longest, loud }
}

/** Kesimden sonra, sonraki kelimeye ya da dosyanın sonuna kadar kalan ses (ms); eşik ayetin yüksek düzeyinin 20 dB altıdır. */
function tailOf(level, end, next = Infinity) {
  const floor = quantile(level, 0.95) - 20
  return level.slice(Math.round(end / FRAME), Math.round(Math.min(next, level.length * FRAME) / FRAME)).filter((x) => x > floor).length * FRAME
}

/** Ayetin verilen bölümleri: { rows, pauses: { kâri: [ardından durulan kelime] }, extra: { kâri: [ardında fazladan ses kalan kelime] } } */
async function check({ surah, verse, parts }) {
  const { verses } = await json(`public/data/surah-${surah}.json`)
  const { timings, arabic_words: list } = verses.find((v) => v.verse_number === verse)
  const clips = []
  for (const reciter of reciters) {
    const times = list.map((_, i) => (timings?.[reciter.id] ?? []).slice(i * 2, i * 2 + 2)).map(([a, b]) => (a >= 0 && b > a ? [a, b] : null))
    if (!times.some(Boolean)) continue
    const { level, pcm } = await listen(reciter, surah, verse)
    clips.push({ reciter: reciter.id, times, level, sound: features(pcm) })
  }
  const edgesOf = (clip, { from, to }) => clip.times[from - 1] && clip.times[to - 1] && [clip.times[from - 1][0], clip.times[to - 1][1]]
  // Öbür kârilerin sınırlarının bu kâride düştüğü yerler; iki kayıt ayet başına bir kez hizalanır.
  const mapped = clips.map((clip) => clips.filter((c) => c !== clip).map((other) => {
    const at = parts.map((p) => edgesOf(other, p))
    const flat = align(other.sound, clip.sound, at.filter(Boolean).flat())
    let n = 0
    return at.map((x) => x && [flat[n++], flat[n++]])
  }))
  const pauses = {}
  const extra = {}
  const rows = clips.flatMap((clip, c) => {
    const { times } = clip
    const mid = (t) => (t[0] + t[1]) / 2
    pauses[clip.reciter] = []
    extra[clip.reciter] = []
    for (let i = 0; i + 1 < times.length; i++) {
      if (!times[i] || !times[i + 1]) continue
      if (quietAndLoud(clip.level, mid(times[i]), mid(times[i + 1])).longest >= PAUSE) pauses[clip.reciter].push(i + 1)
      if (quietAndLoud(clip.level, times[i][1], times[i + 1][0]).loud >= EXTRA) extra[clip.reciter].push(i + 1)
    }
    return parts.flatMap((part, p) => {
      const own = edgesOf(clip, part)
      if (!own) return []
      const [start, end] = own.map((ms) => ms + shift)
      const others = mapped[c].map((m) => m[p]).filter(Boolean)
      const off = others.length ? [start, end].map((ms, i) => Math.round(Math.abs(median(others.map((o) => o[i])) - ms))) : [9999, 9999]
      // Ardından durulan kelimenin sonu sessizliğin neresine konsa doğrudur; erken kesilmişse kalan ses ele verir.
      const free = part.to === times.length || pauses[clip.reciter].includes(part.to)
      if (others.length && free) off[1] = 0
      const tail = free ? tailOf(clip.level, end, times[part.to]?.[0]) : 0
      const stops = pauses[clip.reciter].some((w) => w >= part.from && w < part.to)
      return [{
        ref: part.key, reciter: clip.reciter, off, tail,
        // Komşusuna bağlanarak okunan bölümde kâri durmuşsa kayıt işareti göstermez.
        doubts: [...edges(clip.level, start, end), ...(Math.max(...off) > MAX_OFF ? ['kayma'] : []), ...(stops ? ['duruş'] : []), ...(tail >= TAIL ? ['kesik'] : [])],
      }]
    })
  })
  return { verse: `${surah}:${verse}`, rows, pauses, extra }
}

const group = (keys) => [...Map.groupBy(keys.map(parse), (p) => `${p.surah}:${p.verse}`).values()].map((parts) => ({ surah: parts[0].surah, verse: parts[0].verse, parts }))

if (!isMainThread) {
  parentPort.on('message', async (job) => parentPort.postMessage(await check(job)))
} else {
  const keys = only ?? await lessonKeys()
  const store = new URL('.cache/kari-sonuc.json', root)
  const saved = !shift && !process.argv.includes('--yenile') && existsSync(store) ? JSON.parse(await readFile(store, 'utf8')) : { rows: {}, verses: {} }
  const known = (await json('src/data/kelime-ses.json')).doubtful
  // Yayımlanmış denetimler yinelenmez; 11 surenin kelimeleri takip için her zaman hesaplanır.
  const needed = (k) => only || process.argv.includes('--yenile') || SURAHS.includes(parse(k).surah) || !known[k]
  const jobs = group(keys.filter((k) => !saved.rows[k] && needed(k)))
  const seconds = new Map()
  for (const j of jobs) {
    const { verses } = await json(`public/data/surah-${j.surah}.json`)
    seconds.set(j, Math.max(...Object.values(verses.find((v) => v.verse_number === j.verse).timings).map((t) => t.at(-1))))
  }
  jobs.sort((a, b) => seconds.get(b) - seconds.get(a)) // Uzun ayetler önce: işlemciler birlikte biter.
  const urls = jobs.flatMap((j) => reciters.map((r) => [r, j.surah, j.verse]))
  await Promise.all(Array.from({ length: 12 }, async () => { while (urls.length) await download(...urls.pop()) }))
  if (jobs.length) console.error(`${jobs.length} ayet hesaplanıyor`)
  const write = () => shift ? null : writeFile(store, JSON.stringify(saved))
  let done = 0
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((finish, fail) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) })
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); finish() } }
    worker.on('message', async ({ verse, rows, pauses, extra }) => {
      for (const [key, list] of Map.groupBy(rows, (r) => r.ref)) saved.rows[key] = list
      saved.verses[verse] = { pauses, extra }
      if (++done % 100 === 0) { console.error(`${done} ayet bitti`); await write() }
      next()
    })
    worker.on('error', fail)
    next()
  })))
  // Kalan ses ölçütünden önce hesaplanmış kesimler, hizalama yinelenmeden tamamlanır.
  const missing = keys.flatMap((k) => (saved.rows[k] ?? []).filter((r) => r.tail === undefined))
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let row; (row = missing.pop());) {
      const { surah, verse, to } = parse(row.ref)
      const { timings, arabic_words: list } = (await json(`public/data/surah-${surah}.json`)).verses.find((v) => v.verse_number === verse)
      const t = timings[row.reciter]
      const free = to === list.length || saved.verses[`${surah}:${verse}`].pauses[row.reciter].includes(to)
      row.tail = free ? tailOf((await listen({ ...reciters.find((r) => r.id === row.reciter) }, surah, verse)).level, t[to * 2 - 1], t[to * 2] >= 0 ? t[to * 2] : undefined) : 0
      if (row.tail >= TAIL) row.doubts.push('kesik')
    }
  }))
  await write()
  await report(keys, saved, known)
}

async function report(keys, saved, known) {
  const rows = keys.flatMap((k) => saved.rows[k] ?? [])
  const earlier = keys.filter((k) => !saved.rows[k])
  if (earlier.length) console.log(`Daha önce denetlenmiş, yinelenmeyen: ${earlier.length}`)
  const doubtful = rows.filter((r) => r.doubts.length)
  const count = (name) => doubtful.filter((r) => r.doubts.includes(name)).length
  console.log(`Denetlenen kesim: ${rows.length} (${keys.length - earlier.length} kelime ya da bölüm, ${reciters.length} kâri). Şüpheli: ${doubtful.length} (baş ${count('baş')}, son ${count('son')}, kayma ${count('kayma')}, duruş ${count('duruş')}, kesik ${count('kesik')})`)
  for (const r of reciters) {
    const mine = rows.filter((x) => x.reciter === r.id)
    console.log(`  ${r.name}${r.style ? ` (${r.style})` : ''}: ${mine.filter((x) => x.doubts.length).length} / ${mine.length}`)
  }
  const offs = rows.flatMap((r) => r.off)
  if (offs.length) console.log(`Öbür kârilere göre kayma: ortanca ${median(offs)} ms, %90 ${quantile(offs, 0.9)} ms`)
  const safe = (key) => saved.rows[key] ? saved.rows[key].filter((r) => !r.doubts.length).length : reciters.length - (known[key]?.length ?? reciters.length)
  if (only && only.length < 50) for (const key of only) console.log(`  ${key}: ${safe(key)} güvenilir kesim`)
  console.log(`Hiç güvenilir kesimi olmayan: ${keys.filter((k) => !safe(k)).join(', ') || 'yok'}`)
  if (!process.argv.includes('--yaz') || shift) return

  const old = (await json('src/data/kelime-ses.json')).doubtful
  const all = only ? [...new Set([...Object.keys(old), ...keys])] : keys
  const list = Object.fromEntries(all.map((key) => [key, saved.rows[key] ? reciters.map((r) => r.id).filter((id) => old[key]?.includes(id) || !saved.rows[key].some((x) => x.reciter === id && !x.doubts.length)).sort((a, b) => a - b) : old[key]]).filter(([, l]) => l))
  const head = { format: 1, note: 'scripts/check-word-audio.mjs üretir: denetlenen kelime ya da bölüm → güvenilir kesimi olmayan kâri numaraları. Ders bu kesimleri ve listede olmayan kelimeyi çalmaz.' }
  const lines = (object) => Object.entries(object).map(([k, l]) => `  ${JSON.stringify(k)}: ${JSON.stringify(l)}`).join(',\n')
  await writeFile(new URL('src/data/kelime-ses.json', root), `${JSON.stringify(head).slice(0, -1)},\n"doubtful": {\n${lines(list)}\n}}\n`)

  // Sure ekranı: hangi kelimede takip kapalı, kâri ayetin içinde nerede duruyor?
  const off = {}
  const stops = {}
  for (const s of SURAHS) {
    for (const { verse_number: v, arabic_words: words } of (await json(`public/data/surah-${s}.json`)).verses.filter((x) => x.verse_number > 0)) {
      const verse = saved.verses[`${s}:${v}`]
      const closed = {}
      for (const { id } of reciters) {
        const bad = words.flatMap((_, i) => {
          const row = saved.rows[`${s}:${v}:${i + 1}`]?.find((r) => r.reciter === id)
          return !row || Math.max(...row.off) > MAX_OFF || verse.extra[id]?.some((w) => w === i + 1 || w === i) ? [i + 1] : []
        })
        if (bad.length) closed[id] = bad
      }
      if (Object.keys(closed).length) off[`${s}:${v}`] = closed
      const paused = Object.fromEntries(Object.entries(verse.pauses).filter(([, l]) => l.length))
      if (Object.keys(paused).length) stops[`${s}:${v}`] = paused
    }
  }
  const title = { format: 1, note: 'scripts/check-word-audio.mjs üretir. off: ayet → kâri → zamanı sesle uyuşmayan, takip edilmeyen kelimeler; stops: ayet → kâri → ardından durduğu kelimeler.' }
  await writeFile(new URL('src/data/sure-ses.json', root), `${JSON.stringify(title).slice(0, -1)},\n"off": {\n${lines(off)}\n},\n"stops": {\n${lines(stops)}\n}}\n`)
}
