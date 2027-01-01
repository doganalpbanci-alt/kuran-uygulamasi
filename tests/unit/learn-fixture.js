import data from '../../src/data/mufredat.json'
import published from '../data/ogren-2026-12-28.json'
import { ruleWords } from '../data/uydurma-kurallar'
import { openCurriculum } from '../../src/lib/learn/curriculum'

/** Uygulamadaki ders içeriği. */
export const curriculum = openCurriculum(data)
/** 28.12.2026'da yayımlanan ilk içerik: küçük örnek ve eski kayıt denetimi için. */
export { published as sample }

/** Uydurma paket: adres → metin. Ayetin öbür kelimeleri anlamsız dolgudur. */
export function packOf(words) {
  const verses = {}
  for (const [ref, text] of Object.entries(words)) {
    const [s, v, w] = ref.split(':').map(Number)
    const units = (verses[`${s}:${v}`] ??= [])
    units[w - 1] = `${text} `
  }
  for (const units of Object.values(verses)) {
    for (let i = 0; i < units.length; i++) units[i] ??= 'ب '
  }
  return { verses }
}

/** Örnek içeriğin adreslerine, ön koşul hecelerinin ters dizilmesiyle uydurma kelimeler koyar; kurallarınki uydurma-kurallar.js'tendir. */
export function packFor(data) {
  const byId = new Map(data.items.map((it) => [it.id, it]))
  const spelled = data.items.filter((it) => it.type === 'kelime' && it.needs.every((id) => byId.get(id).text))
  return packOf(
    Object.fromEntries([
      ...spelled.map((it) => [it.ref, [...it.needs].reverse().map((id) => byId.get(id).text).join('')]),
      ...ruleWords(data.items),
    ]),
  )
}

/** Motoru zorlayan büyük, uydurma içerik: 28 harf, 84 hece, 6 kural, 240 kelime, 200 anlam. */
export function bigContent() {
  const letters = [...'المنهيوربتكعفقسدذحجخشصضزثطغظ']
  const marks = ['\u064e', '\u0650', '\u064f']
  const items = []
  const words = {}
  const source = ['a', 'b']
  letters.forEach((text, i) => {
    const group = Math.floor(i / 4)
    items.push({ id: `h${i}`, type: 'harf', stage: 1, part: `harf${group}`, text, source,
      needs: i < 4 ? [] : [`h${i - 4}`] })
    if (i % 4 < 3 && i < 27) return
    for (const [m, mark] of marks.entries()) {
      for (let j = group * 4; j <= i; j++) {
        items.push({ id: `e${j}-${m}`, type: 'hece', stage: 1, part: `hece${group}-${m}`,
          text: letters[j] + mark, needs: [`h${j}`], source })
      }
    }
  })
  let n = 0
  const word = (needs) => {
    n++
    const ref = `${1 + (n % 100)}:${1 + Math.floor(n / 100)}:1`
    words[ref] = needs.map((id) => items.find((it) => it.id === id).text).join('')
    return ref
  }
  for (let k = 0; k < 6; k++) {
    items.push({ id: `r${k}`, type: 'kural', stage: 2, part: `kural${k}`, title: `Kural ${k}`,
      body: 'Uydurma', needs: k ? [`r${k - 1}`] : ['e27-2', 'e0-0'], source,
      examples: Array.from({ length: 20 }, () => word([`e0-0`, `e27-2`])) })
  }
  const readings = []
  for (let k = 0; k < 240; k++) {
    const stage = k < 60 ? 1 : k < 100 ? 2 : k < 200 ? 3 : 4
    const needs = [`e${k % 28}-${k % 3}`, `e${(k * 5) % 28}-${(k + 1) % 3}`]
    const it = { id: `w${k}`, type: 'kelime', stage, part: `kelime${stage}`, ref: word(needs), needs: [...new Set(needs)], source }
    readings.push(it)
    items.push(it)
  }
  for (let k = 0; k < 200; k++) {
    const stage = k < 120 ? 3 : 4
    items.push({ id: `m${k}`, type: 'anlam', stage, part: `anlam${stage}`, ref: readings[k].ref,
      meaning: `uydurma ${k}`, needs: [`w${k}`], source })
  }
  // Parçalar bölünmesin diye tür ve parçaya göre sıralı eklendi.
  return {
    data: { format: 1, version: 'test', sources: { a: { title: 'a', where: 'a' }, b: { title: 'b', where: 'b' } }, items },
    pack: packOf(words),
  }
}
