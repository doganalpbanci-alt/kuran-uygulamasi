import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import checked from '../../src/data/kelime-ses.json'
import { wordClip } from '../../src/lib/learn/audio'
import { RECITERS } from '../../src/lib/recitation'
import { updatePrefs } from '../../src/lib/prefs'
import { curriculum } from './learn-fixture'

beforeEach(() => {
  vi.stubGlobal('fetch', async (url) => {
    const file = /surah-\d+\.json/.exec(url)[0]
    return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url))) }
  })
})

describe('kelimenin kâri kaydı', () => {
  // Hangi kelimenin komşusuyla dinletildiği metin paketinden çıkar; burada o kelimeyi kapsayan kayıt aranır.
  const keyOf = (ref) => {
    const [s, v, w] = ref.split(':').map(Number)
    return Object.keys(checked.doubtful).find((key) => {
      const [a, b, words] = key.split(':')
      const [from, to = from] = words.split('-').map(Number)
      return Number(a) === s && Number(b) === v && from <= w && w <= to
    })
  }

  it('hangi kâri seçili olursa olsun kesimi şüpheli kayıt çalınmaz', async () => {
    for (const reciter of RECITERS) {
      updatePrefs({ reciterId: reciter.id })
      for (const [key, doubtful] of Object.entries(checked.doubtful)) {
        const clip = await wordClip(key)
        if (!clip) continue
        const used = RECITERS.find((r) => r.audio_base && clip.url.startsWith(r.audio_base))
        expect(doubtful).not.toContain(used.id)
        expect(clip.end).toBeGreaterThan(clip.start)
      }
    }
  })

  it('müfredatın her kelimesi denetlenmiştir; 1. ve 2. basamakta hepsinin güvenilir kaydı vardır', async () => {
    for (const it of curriculum.items) {
      for (const ref of [...(it.examples ?? []), ...(it.contrast ?? []), ...(it.ref ? [it.ref] : [])]) {
        const key = checked.doubtful[ref] ? ref : keyOf(ref)
        expect([ref, Boolean(key)]).toEqual([ref, true])
        if (it.stage < 3) expect([ref, Boolean(await wordClip(ref))]).toEqual([ref, true])
      }
    }
  })

  it('iki kelimelik bölüm ilkinin başından ikincisinin sonuna çalar', async () => {
    updatePrefs({ reciterId: 2 })
    const key = Object.keys(checked.doubtful).find((k) => k.includes('-') && !checked.doubtful[k].includes(2))
    const [s, v, words] = key.split(':')
    const [from, to] = words.split('-').map(Number)
    const verse = JSON.parse(readFileSync(new URL(`../../public/data/surah-${s}.json`, import.meta.url))).verses.find((x) => x.verse_number === Number(v))
    expect(await wordClip(key)).toMatchObject({ start: verse.timings[2][(from - 1) * 2], end: verse.timings[2][to * 2 - 1] })
  })

  it('kesimleri denetlenmemiş kelime çalınmaz', async () => {
    expect(checked.doubtful['2:255:1']).toBeUndefined()
    expect(await wordClip('2:255:1')).toBeNull()
  })
})
