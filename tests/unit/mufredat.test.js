import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validateContent } from '../../src/lib/learn/content'
import { itemSeconds } from '../../src/lib/learn/lesson'
import { SETTINGS } from '../../src/lib/learn/settings'
import data from '../../src/data/mufredat.json'
import published from '../data/ogren-2026-12-28.json'
import before from '../data/ogren-06.json'

// Örneklerin gerçekten okunabildiğini metin paketi olmadan sınayamayız (paket
// depoya girmez): o denetim scripts/check-mufredat.mjs'tedir.
const byId = new Map(data.items.map((it) => [it.id, it]))
const rules = data.items.filter((it) => it.type === 'kural')

describe('okuma müfredatı', () => {
  it('motorun içerik biçimine uyar', () => {
    expect(validateContent(data)).toEqual([])
  })

  it('28 harfin tamamını ve her birinin üç harekesini taşır', () => {
    const letters = data.items.filter((it) => it.type === 'harf').map((it) => it.text)
    expect([...letters].sort()).toEqual([...'ابتثجحخدذرزسشصضطظعغفقكلمنهوی'].sort())
    for (const c of letters) {
      for (const mark of ['\u064e', '\u0650', '\u064f']) {
        expect(data.items.some((it) => it.type === 'hece' && it.text === c + mark)).toBe(true)
      }
    }
  })

  it('ön koşul hep önceki derstedir; her kuraldan 28 harfe ulaşılır', () => {
    const seen = new Set()
    for (const it of data.items) {
      expect(it.needs.filter((id) => !seen.has(id))).toEqual([])
      seen.add(it.id)
    }
    const all = new Set()
    const walk = (id) => { if (!all.has(id)) { all.add(id); byId.get(id).needs.forEach(walk) } }
    walk(rules[0].id)
    expect([...all].filter((id) => id.startsWith('harf-'))).toHaveLength(28)
    rules.slice(1).forEach((r, i) => expect(r.needs).toEqual([rules[i].id]))
  })

  it('yayımlanmış ögelerin kimliği, metni ve adresi değişmemiştir', () => {
    for (const old of published.items) {
      const { id, type, text, ref, part, needs } = byId.get(old.id) ?? {}
      expect({ id, type, text, ref, part, needs }).toEqual({
        id: old.id, type: old.type, text: old.text, ref: old.ref, part: old.part, needs: old.needs,
      })
    }
  })

  it('06 sürümünün ögeleri aynı, örnekleri aynı sıradadır; yeniler sona eklenmiştir', () => {
    for (const { examples, ...old } of before.items) {
      expect(byId.get(old.id)).toMatchObject(old)
      if (examples) expect(byId.get(old.id).examples.slice(0, examples.length)).toEqual(examples)
    }
    for (const { id, ref, examples } of before.stage3) {
      if (ref) expect(byId.get(id).ref).toBe(ref)
      else expect(byId.get(id).examples.slice(0, examples.length)).toEqual(examples)
    }
    const order = data.items.filter((it) => it.stage <= 2).map((it) => it.id)
    expect(order).toEqual(before.items.map((it) => it.id))
  })

  it('her dersin açıklaması, ölçme sorusu ve sayfası yazılı kaynağı vardır', () => {
    const parts = new Set(data.items.map((it) => it.part))
    const covered = data.lessons.flatMap((l) => l.parts)
    expect(new Set(covered)).toEqual(parts)
    expect(covered).toHaveLength(parts.size)
    for (const l of data.lessons) {
      expect(l.ask.trim()).not.toBe('')
      expect(l.body ?? byId.get(l.parts[0]).body).toBeTruthy()
    }
    for (const x of [...data.lessons, ...rules, ...data.rare]) {
      expect(x.source.length).toBeGreaterThan(0)
      for (const key of x.source) expect(data.sources[key].where).toMatch(/^s\. \d+$/)
    }
  })

  it('örnekler gerçek adreslerdir ve birden çok kez kullanılmaz', () => {
    const refs = data.items.flatMap((it) => [...(it.examples ?? []), ...(it.contrast ?? []), ...(it.ref ? [it.ref] : [])])
    expect(new Set(refs).size).toBe(refs.length)
    const surahs = new Map()
    for (const ref of refs) {
      const [s, v, w] = ref.split(':').map(Number)
      if (!surahs.has(s)) surahs.set(s, JSON.parse(readFileSync(new URL(`../../public/data/surah-${s}.json`, import.meta.url))).verses)
      const verse = surahs.get(s).find((x) => x.verse_number === v)
      expect(verse.arabic_words[w - 1]).toBeTruthy()
      for (const t of Object.values(verse.timings)) expect(t.at(-1)).toBeLessThanOrEqual(SETTINGS.seconds.dinle * 1000)
    }
  })

  it('her öge yeni konu süresine sığar', () => {
    const room = Math.min(...Object.values(SETTINGS.shares).map((s) => s.yeni))
    for (const it of data.items) expect(itemSeconds(it, undefined)).toBeLessThanOrEqual(room)
  })

  it('Kur’an kelimesi yazılmamıştır: Arapça yalnızca tek harf ve hecedir', () => {
    const strings = []
    const walk = (v) => { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk) }
    walk(data)
    for (const s of strings) expect(s).not.toMatch(/\p{Script=Arabic}\p{M}*\p{Script=Arabic}/u)
  })
})
