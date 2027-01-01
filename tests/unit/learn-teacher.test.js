import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { cutRange, cutWav, edits, findSounds, findStarts, readRows, rowItems, ROW_NUMBERS } from '../../src/lib/learn/teacher'
import { RATE, pitch, plan, random, render, toneOf } from '../data/ton-kaydi'
import { curriculum } from './learn-fixture'

const read = (samples) => {
  const sounds = findSounds(samples, RATE)
  const file = { ms: Math.round((samples.length / RATE) * 1000), sounds, starts: findStarts(sounds), checked: [] }
  return { file, rows: readRows(file) }
}
const pitchAt = (samples, [s, e]) => pitch(samples.subarray((s * RATE) / 1000, (e * RATE) / 1000))
/** Satırın sesleri gerçekten o satırın mı? Numara ve ardından gelen numara dahil. */
const truth = (samples, row, r) => r.at.every((a, c) => pitchAt(samples, a) === toneOf(row, c))
/** Dürüst dinleyici: yalnızca numaraları tanır, harfleri bilmez. */
const hears = (samples, row, r) =>
  pitchAt(samples, r.at[0]) === toneOf(row, 0) && (row === 28 ? r.next === null : pitchAt(samples, r.next) === toneOf(row + 1, 0))

describe('satır düzeni', () => {
  it('hocaya verilen listeyle aynıdır ve 112 ayrı ögeyi karşılar', () => {
    const script = readFileSync(new URL('../../scripts/build-hoca.mjs', import.meta.url), 'utf8')
    const letters = [...(/const LETTERS = \[\.\.\.'(.+?)'\]/.exec(script)[1])].map((c) => (c === 'ى' ? 'ی' : c))
    const byId = new Map(curriculum.items.map((it) => [it.id, it]))
    expect(ROW_NUMBERS.map((n) => byId.get(rowItems(n)[0]).text)).toEqual(letters)
    for (const n of ROW_NUMBERS) {
      expect(rowItems(n).map((id) => byId.get(id).text)).toEqual(['', '\u064e', '\u0650', '\u064f'].map((m) => letters[n - 1] + m))
    }
    const ids = ROW_NUMBERS.flatMap(rowItems)
    expect(new Set(ids).size).toBe(112)
    expect([...ids].sort()).toEqual(curriculum.items.filter((it) => it.text).map((it) => it.id).sort())
  })
})

describe('sağlam kayıt', () => {
  it.each([
    ['eşit aralıklı', {}, {}],
    ['satır arası uzun', { gap: 1800, rowGap: 3200, vary: 0.1 }, {}],
    ['aralıklar insan gibi değişken', { vary: 0.25, seed: 5 }, {}],
    ['hızlı okuyuş', { gap: 1000, vary: 0.1 }, {}],
    ['gürültülü oda', { vary: 0.1 }, { noise: 0.02 }],
    ['tam sessiz arka plan', {}, { noise: 0 }],
  ])('%s: 112 sesin 112\'si doğru harfle eşleşir', (_, shape, sound) => {
    const samples = render(plan(shape), sound)
    const { file, rows } = read(samples)
    let right = 0
    for (const n of ROW_NUMBERS) {
      expect(rows[n].state).toBe('aday')
      rowItems(n).forEach((id, i) => {
        const wav = new Int16Array(cutWav(samples, RATE, cutRange(file.sounds, rows[n].at[i + 1], file.ms)), 44)
        const column = ['', '-064E', '-0650', '-064F'].findIndex((m) => id === rowItems(n)[0].replace('harf', m ? 'hece' : 'harf') + m) + 1
        if (pitch(Float32Array.from(wav)) === toneOf(n, column)) right++
      })
    }
    expect(right).toBe(112)
  })

  it('boş ya da yalnızca gürültü olan kayıtta ses bulunmaz', () => {
    expect(findSounds(new Float32Array(RATE * 20), RATE)).toEqual([])
    expect(findSounds(render([], { lead: 20000, noise: 0.1 }), RATE)).toEqual([])
  })
})

const at = (list, row, c) => list.findIndex((x) => x.row === row && x.c === c)
const noise = (ms, gap) => ({ f: 0, row: 0, c: 9, ms, gap, hiss: true })
/** Bozma işlemleri; hepsi planı değiştirir. `beat`: okuyucu ritmi bozmadan. */
const FAULTS = {
  'atlanan ses': (list, row, c) => list.splice(at(list, row, c), 1),
  'atlanan ses, yeri boş': (list, row, c) => {
    const i = at(list, row, c)
    const [gone] = list.splice(i, 1)
    if (i) list[i - 1].gap += gone.ms + gone.gap
  },
  'fazla ses': (list, row, c) => list.splice(at(list, row, c) + 1, 0, noise(300, 2000)),
  'aralıkta öksürük': (list, row, c) => {
    const x = list[at(list, row, c)]
    list.splice(at(list, row, c) + 1, 0, noise(250, x.gap / 2))
    x.gap /= 2
  },
  'yinelenen ses': (list, row, c) => list.splice(at(list, row, c), 0, { ...list[at(list, row, c)] }),
  'birleşik ses': (list, row, c) => { list[at(list, row, c)].gap = 90 },
  'çok yakın ses': (list, row, c) => { list[at(list, row, c)].gap = 380 },
}

// Yüzlerce kayıt üretilir; yavaş makinede varsayılan 5 saniye yetmeyebilir.
vi.setConfig({ testTimeout: 30_000 })

describe('bozuk kayıt', () => {
  for (const [gapName, shape] of [['eşit aralık', {}], ['uzun satır arası', { gap: 1700, rowGap: 3200 }]]) {
    it.each(Object.entries(FAULTS))(`%s (${gapName}): hiçbir satır yanlış eşleşmez, bozuk satır eksik kalır`, (_, fault) => {
      for (const [row, c] of [[1, 1], [3, 0], [7, 2], [12, 4], [20, 3], [28, 2], [28, 4]]) {
        const list = plan({ ...shape, vary: 0.05 })
        fault(list, row, c)
        const samples = render(list)
        const { rows } = read(samples)
        for (const n of ROW_NUMBERS) if (rows[n].state === 'aday') expect([n, truth(samples, n, rows[n])]).toEqual([n, true])
        // Ötreden sonraki hata satır arasındadır; sonraki satırı da bozmuş olabilir.
        if (c < 4) expect(rows[row].state).toBe('eksik')
      }
    })
  }

  it('satır araları belliyse yalnızca bozuk satır eksik kalır', () => {
    const list = plan({ gap: 1700, rowGap: 3200, vary: 0.05 })
    FAULTS['atlanan ses'](list, 7, 2)
    FAULTS['yinelenen ses'](list, 15, 3)
    const { rows } = read(render(list))
    expect(ROW_NUMBERS.filter((n) => rows[n].state !== 'aday')).toEqual([7, 15])
  })

  it('sayıca götürülse de bitişik okunan ses onaya açılmaz; "dinledim" demek onu açmaz', () => {
    const merges = {
      'numara ile ad bitişik, sonda gürültü': (list, row) => {
        list[at(list, row, 0)].gap = 100
        list.splice(at(list, row, 4) + 1, 0, noise(200, 2000))
      },
      'ad ile üstün bitişik, ötre iki kez': (list, row) => {
        list[at(list, row, 1)].gap = 100
        FAULTS['yinelenen ses'](list, row, 4)
      },
      ...Object.fromEntries([[80, 60], [120, 100], [150, 60], [150, 190], [200, 60], [240, 60]].map(([ms, gap]) => [
        `${ms} ms yanlış hece, ${gap} ms sonra doğrusu`,
        (list, row) => list.splice(at(list, row, 2), 0, { f: toneOf(row, 3), row, c: 9, ms, gap }),
      ])),
    }
    for (const [name, fault] of Object.entries(merges)) {
      for (const row of [7, 27]) {
        const list = plan({ vary: 0.05 })
        fault(list, row)
        const { file } = read(render(list))
        for (const f of [file, edits.check(file, row)]) {
          const { state, suspect } = readRows(f)[row]
          expect([name, row, state, suspect]).toEqual([name, row, 'eksik', true])
        }
      }
    }
  })

  it('rastgele çok hatalı 100 kayıtta numara onayından geçen hiçbir satır yanlış değildir', () => {
    const names = Object.keys(FAULTS)
    let approved = 0
    let refused = 0
    for (let seed = 1; seed <= 100; seed++) {
      const rnd = random(seed)
      const list = plan({ gap: 1200, rowGap: seed % 2 ? 1200 : 2400, vary: 0.08, seed })
      // Hatalar ayrı satırlardadır: aynı satırda birbirini götüren iki hatayı
      // (atlanan ve ritmi bozmayan fazla ses) yalnızca hoca duyabilir.
      const used = new Set()
      for (let i = 0; i < 1 + Math.floor(rnd() * 4); i++) {
        const row = 1 + Math.floor(rnd() * 28)
        if (used.has(row)) continue
        used.add(row)
        FAULTS[names[Math.floor(rnd() * names.length)]](list, row, Math.floor(rnd() * 5))
      }
      // Kimi kayıtta bütün satır atlanır ya da yeniden okunur.
      if (seed % 5 === 0) list.splice(at(list, 9, 0), 5)
      if (seed % 7 === 0) list.splice(at(list, 22, 0), 0, ...plan({ gap: 1200 }).slice(105, 110))
      const samples = render(list)
      const { file } = read(samples)
      // Otomatik başlangıç yoksa dinleyici 1 ve 15 numaralarını gösterir.
      let edited = file
      if (!Object.keys(file.starts).length) {
        for (const n of [1, 15]) {
          const k = file.sounds.findIndex((x) => pitchAt(samples, x) === toneOf(n, 0))
          if (k >= 0) edited = edits.start(edited, k, n)
        }
      }
      const rows = readRows(edited)
      for (const n of ROW_NUMBERS) {
        if (rows[n].state === 'eksik') continue
        if (!hears(samples, n, rows[n])) { refused++; continue }
        approved++
        expect([seed, n, truth(samples, n, rows[n])]).toEqual([seed, n, true])
      }
    }
    expect(approved).toBeGreaterThan(1000)
    expect(refused).toBeGreaterThan(0)
  })
})

describe('elle düzeltme', () => {
  it('fazla ses silinince, birleşik ses ayrılınca satır tamamlanır', () => {
    const list = plan({ vary: 0.05 })
    FAULTS['fazla ses'](list, 4, 2)
    const samples = render(list)
    const { file, rows } = read(samples)
    expect(Object.values(rows).every((r) => r.state === 'eksik')).toBe(true)
const extra = 18 // 4. satırın üstününden hemen sonra
    expect(pitchAt(samples, file.sounds[extra])).not.toBe(toneOf(4, 3))
    const fixed = edits.drop(file, extra)
    const after = readRows(fixed)
    for (const n of ROW_NUMBERS) expect([after[n].state, truth(samples, n, after[n])]).toEqual(['aday', true])

    const merged = plan({ vary: 0.05 })
    FAULTS['birleşik ses'](merged, 2, 2)
    const two = read(render(merged))
    const k = 7
    const [s] = two.file.sounds[k]
    const split = edits.split(two.file, k, s + 330)
    expect(split.sounds).toHaveLength(140)
  })

  it('başlangıç gösterilince satırlar oradan sayılır; çelişen başlangıç silinir', () => {
    const list = plan()
    FAULTS['atlanan ses'](list, 5, 3)
    const samples = render(list)
    let { file } = read(samples)
    file = edits.start(file, 0, 1)
    expect(readRows(file)[4]).toMatchObject({ state: 'oneri' })
    file = edits.start(file, 24, 6)
    // 1 ile 6 arasında bir ses eksik; hangi satırda olduğu bilinmeden hiçbiri verilmez.
    for (const n of [1, 2, 3, 4, 5]) expect(readRows(file)[n].state).toBe('eksik')
    file = edits.start(file, 20, 5)
    const rows = readRows(file)
    expect([1, 2, 3, 4, 5, 6].map((n) => rows[n].state)).toEqual(['oneri', 'oneri', 'oneri', 'oneri', 'eksik', 'aday'].with(0, 'aday'))
    for (const n of ROW_NUMBERS) if (rows[n].at) expect(truth(samples, n, rows[n])).toBe(true)
    expect(edits.start(file, 3, 7).starts).toEqual({ 1: 0, 7: 3 })
  })

  it('tek satırlık dosyada tam beş ses aranır', () => {
    const one = plan().slice(30, 35)
    const ok = findSounds(render(one), RATE)
    expect(readRows({ sounds: ok, starts: {}, only: 7 })[7].state).toBe('aday')
    const six = findSounds(render([...one, noise(300, 1500)]), RATE)
    expect(readRows({ sounds: six, starts: {}, only: 7 })[7].state).toBe('eksik')
  })
})
