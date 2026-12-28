// Tanzil karşılaştırması ile iç denetimin neyi görüp neyi göremediğini ölçer:
// rastgele bir harekeyi bozar, denetimlerin yakalayıp yakalamadığını sayar.
//   node scripts/measure-checks.mjs [deneme sayısı]
import { randomInt } from 'node:crypto'
import { readGuide, readTanzil } from './lib/sources.mjs'
import { crossCheck, selfCheck } from './lib/verify.mjs'

const { verses } = await readGuide()
const tanzil = await readTanzil()
const keys = [...verses.keys()]
const MARKS = [...'\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0653\u0656\u0670']
const name = (c) => (c ? `U+0${c.codePointAt(0).toString(16)}` : 'silindi')

let caught = 0
const missed = {}
const total = Number(process.argv[2] ?? 20000)
for (let n = 0; n < total; n++) {
  const key = keys[randomInt(keys.length)]
  const chars = [...verses.get(key)]
  const at = chars.flatMap((c, i) => (MARKS.includes(c) ? [i] : []))
  const i = at[randomInt(at.length)]
  const old = chars[i]
  const options = ['', ...MARKS].filter((m) => m !== old)
  chars[i] = options[randomInt(options.length)]
  const one = new Map([[key, chars.join('')]])
  const reference = new Map([[key, tanzil.get(key)]])
  if (crossCheck(one, reference).unexplained.length || selfCheck(one, reference).length) caught++
  else {
    const kind = `${name(old)} → ${name(chars[i])}`
    ;(missed[kind] ??= []).push(key)
  }
}
console.log(`Deneme: ${total} · yakalanan: ${caught} · kaçan: ${total - caught}`)
for (const [kind, list] of Object.entries(missed).sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${String(list.length).padStart(5)}  ${kind}  (${list.slice(0, 5).join(', ')})`)
}
