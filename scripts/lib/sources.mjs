import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Veri kaynakları. Her biri belirli bir sürüme ve özete bağlıdır; içerik
 * değişmişse betikler durur. Dosyalar yalnızca yerelde `.cache/kaynak`
 * altında tutulur, depoya girmez (bkz. docs/KAYNAKLAR.md).
 */
export const SOURCES = {
  acikKopya: {
    file: 'acik-kopya.json',
    url: 'https://raw.githubusercontent.com/alperenugus/Kuran/ccc6caa2a1f7cf213b84a5b6b86a4a337105f6b8/kuran.json',
    sha256: 'af68060a3e517b15be8ac9a601594429a3f67e52034efa9d26e50d402fa35fda',
  },
  tanzil: {
    file: 'tanzil-uthmani.txt',
    url: 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true',
    // Dosya sonundaki telif satırında yıl değiştiği için yalnızca ayetler özetlenir.
    digestOf: (text) => text.split('\n').filter((l) => /^\d+\|/.test(l)).join('\n'),
    sha256: '36da55e256f54f4838b6fa1c78781734346c8d9ffde52daf5a3cbfa32626a08c',
  },
  corpus: {
    file: 'quran-morphology.txt',
    url: 'https://raw.githubusercontent.com/mustafa0x/quran-morphology/8f38b39016824284f9ed16ae15069ff9102c4acf/quran-morphology.txt',
    sha256: '742bfac59941b2cb09736d5b7aae694af50792261fb8450cbf6afafcc340645f',
  },
}

const DIR = fileURLToPath(new URL('../../.cache/kaynak/', import.meta.url))

export const sha256 = (data) => createHash('sha256').update(data).digest('hex')

/** Kaynağı yerelden okur; yoksa indirir. Özeti tutmayan dosya hatadır. */
export async function readSource(name) {
  const { file, url, digestOf = (t) => t, sha256: expected } = SOURCES[name]
  const path = join(DIR, file)
  if (!existsSync(path)) {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) })
    if (!res.ok) throw new Error(`${name} indirilemedi: ${res.status}`)
    await mkdir(DIR, { recursive: true })
    await writeFile(path, Buffer.from(await res.arrayBuffer()))
  }
  const text = await readFile(path, 'utf8')
  const actual = sha256(digestOf(text))
  if (actual !== expected) {
    throw new Error(`${file} beklenen sürüm değil (sha256 ${actual}). Silip yeniden dene.`)
  }
  return text
}

/** Açık kopya: { verses: Map("sure:ayet" → standart Unicode metin), names: { [sure]: ad } }. */
export async function readGuide() {
  const { surahs } = JSON.parse(await readSource('acikKopya'))
  return {
    verses: new Map(
      surahs.flatMap((s) => s.ayahs.map((a) => [`${s.number}:${a.ayah}`, a.text_unicode])),
    ),
    names: Object.fromEntries(surahs.map((s) => [s.number, s.name_arabic_unicode])),
  }
}

/** Tanzil: aynı biçim. Sure başlarına eklenmiş besmele çıkarılır. */
export async function readTanzil() {
  const verses = new Map()
  for (const line of (await readSource('tanzil')).split('\n')) {
    const [s, a, text] = line.trim().split('|')
    if (text) verses.set(`${s}:${a}`, text)
  }
  const besmele = verses.get('1:1').split(' ').length
  for (let s = 2; s <= 114; s++) {
    if (s === 9) continue
    verses.set(`${s}:1`, verses.get(`${s}:1`).split(' ').slice(besmele).join(' '))
  }
  return verses
}

/** Sözcük çözümlemesi: Map("sure:ayet" → [{ text, segments: [[metin, tür, özellikler]] }]). */
export async function readCorpus() {
  const verses = new Map()
  for (const line of (await readSource('corpus')).split('\n')) {
    if (!line) continue
    const [ref, text, pos, features] = line.split('\t')
    const [s, a, w] = ref.split(':')
    const key = `${s}:${a}`
    if (!verses.has(key)) verses.set(key, [])
    const word = (verses.get(key)[w - 1] ??= { text: '', segments: [] })
    word.text += text
    word.segments.push([text, pos, features.split('|')])
  }
  return verses
}
