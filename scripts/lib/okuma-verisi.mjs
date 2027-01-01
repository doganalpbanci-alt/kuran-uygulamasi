import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { needs } from './okuma.mjs'
import { readCorpus } from './sources.mjs'

const ROOT = new URL('../../', import.meta.url)
export const json = (path) => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'))

/** Yereldeki metin paketi: verilen dosya, yoksa .cache/paket'teki tek paket. */
export function readPack(file) {
  if (file) return JSON.parse(readFileSync(file, 'utf8'))
  const dir = new URL('.cache/paket/', ROOT)
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : []
  if (files.length !== 1) {
    throw new Error(`.cache/paket içinde ${files.length} paket var. Paketi yolla ver ya da üret: node scripts/build-package.mjs --deneme`)
  }
  return JSON.parse(readFileSync(new URL(files[0], dir), 'utf8'))
}

/** Bütün kelimeler: adres, metin, istediği bilgiler kelime zamanı olan kâri sayısı, ayetin en uzun süresi. */
export async function readWords(pack) {
  const corpus = await readCorpus()
  const words = []
  for (let s = 1; s <= 114; s++) {
    const audio = new Map(json(`public/data/surah-${s}.json`).verses.filter((v) => v.verse_number > 0).map((v) => [v.verse_number, v]))
    for (const v of audio.keys()) {
      const { timings } = audio.get(v)
      const seconds = Math.max(...Object.values(timings).map((t) => t.at(-1))) / 1000
      pack.verses[`${s}:${v}`].forEach((unit, i) => {
        const clips = Object.values(timings).filter((t) => t[i * 2] >= 0 && t[i * 2 + 1] > t[i * 2]).length
        words.push({ ref: `${s}:${v}:${i + 1}`, surah: s, text: unit.trim(), needs: needs(pack, corpus, s, v, i + 1), clips, seconds })
      })
    }
  }
  return words
}
