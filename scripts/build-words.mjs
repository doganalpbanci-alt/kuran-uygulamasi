// Quranic Arabic Corpus'tan her kelimenin temel biçimini, kökünü ve sıklığını
// çıkarır: src/data/kelime.json (GPLv3; bkz. docs/KAYNAKLAR.md).
//
// Ayet metni içermez; kelimeler "sure:ayet" altında sırayla, numarayla tutulur.
import { writeFile } from 'node:fs/promises'
import { readCorpus, SOURCES } from './lib/sources.mjs'

const ids = new Map()
const stems = []
const verses = {}

function stemId([, pos, features]) {
  const value = (name) => features.find((f) => f.startsWith(`${name}:`))?.slice(name.length + 1) ?? null
  const lemma = value('LEM')
  const root = value('ROOT')
  // Zamir ve kesik harflerin kaynakta temel biçimi yok; tür etiketi taşınır.
  const tag = lemma ? null : features.includes('PRON') ? features.filter((f) => f !== 'PRON').join('|') : 'INL'
  const key = JSON.stringify([lemma, root, tag, lemma ? null : pos])
  if (!ids.has(key)) {
    ids.set(key, stems.length)
    stems.push(lemma ? [lemma, root, 0] : [null, null, 0, tag])
  }
  return ids.get(key)
}

let words = 0
for (const [key, list] of await readCorpus()) {
  verses[key] = list.map(({ segments }) => {
    words++
    const own = segments.filter(([, , f]) => !f.includes('PREF') && !f.includes('SUFF')).map(stemId)
    if (!own.length) throw new Error(`${key}: gövdesiz kelime`)
    for (const id of new Set(own)) stems[id][2]++
    return own.length === 1 ? own[0] : own
  })
}

const data = {
  notice:
    'Derived from the Quranic Arabic Corpus morphology, version 0.4, Copyright (C) 2011 Kais Dukes, ' +
    'https://corpus.quran.com, as modified in https://github.com/mustafa0x/quran-morphology. ' +
    'License: GNU General Public License v3 (public/lisanslar/GPL-3.0.txt). ' +
    'Modified 2026-12-28 for this app: only stem lemma, root and word counts are kept ' +
    '(scripts/build-words.mjs).',
  source: SOURCES.corpus.url,
  words,
  // [temel biçim, kök, kaç kelimede geçtiği] ya da [null, null, sayı, tür etiketi]
  stems,
  verses,
}
await writeFile(new URL('../src/data/kelime.json', import.meta.url), JSON.stringify(data))
console.log(`${words} kelime, ${stems.length} farklı gövde`)
