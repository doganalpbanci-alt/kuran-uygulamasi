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
  it('hangi kâri seçili olursa olsun kesimi şüpheli kayıt çalınmaz; her kelimenin güvenilir kaydı vardır', async () => {
    const refs = curriculum.items.filter((it) => it.type === 'kelime').map((it) => it.ref)
    expect(Object.keys(checked.doubtful).filter((ref) => !refs.includes(ref))).toEqual([])
    for (const reciter of RECITERS) {
      updatePrefs({ reciterId: reciter.id })
      for (const ref of refs) {
        const clip = await wordClip(ref)
        const used = RECITERS.find((r) => r.audio_base && clip.url.startsWith(r.audio_base))
        expect(checked.doubtful[ref] ?? []).not.toContain(used.id)
        expect(clip.end).toBeGreaterThan(clip.start)
      }
    }
  })
})
