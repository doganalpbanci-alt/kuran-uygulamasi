// 28 harfin ders ekranındaki bütün yazılışlarını telefon ekranı genişliğinde, açık ve
// koyu temada çizer; soruda gösterilen biçim ile doğru seçeneğin aynı görünmediğini
// noktaları sayarak denetler.
//
//   node scripts/check-glyphs.mjs        görüntüler: .cache/goruntu/harfler/
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { POSITIONS, promptShape, shapeAt } from '../src/lib/learn/content.js'
import { openCurriculum } from '../src/lib/learn/curriculum.js'

const json = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
const { items } = openCurriculum(await json('../src/data/mufredat.json'))
const font = (await readFile(new URL('../src/assets/ScheherazadeNew-Regular.ttf', import.meta.url))).toString('base64')
const out = new URL('../.cache/goruntu/harfler/', import.meta.url)
await mkdir(out, { recursive: true })

const letters = items.filter((it) => it.type === 'harf')
const heces = (code) => items.filter((it) => it.type === 'hece' && it.id.startsWith(`hece-${code}-`))
const browser = await chromium.launch()
for (const [theme, ink, paper] of [['acik', '#201e19', '#faf7ef'], ['koyu', '#f3ede0', '#14211c']]) {
  const page = await browser.newPage({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2 })
  const cell = (text, name) => `<td><b>${text}</b><i>${name}</i></td>`
  for (let g = 0; g < 7; g++) {
    await page.setContent(`<style>@font-face{font-family:K;src:url(data:font/ttf;base64,${font})}
      body{margin:0;background:${paper};color:${ink};font:10px sans-serif} table{width:100%;direction:rtl;border-collapse:collapse}
      td{text-align:center;border:1px solid #8886} b{font:400 44px/1.9 K;display:block} i{font-style:normal}</style><table>
      ${letters.slice(g * 4, g * 4 + 4).map((it) => `<tr>${cell(it.text, 'yalın')}${POSITIONS.map((p) => cell(shapeAt(it.text, p), p)).join('')}</tr>
      <tr>${heces(it.id.slice(5)).map((h) => cell(h.text, 'hece') + cell(shapeAt(h.text, 'basta'), 'basta')).slice(0, 3).join('')}</tr>`).join('')}</table>`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: fileURLToPath(new URL(`${theme}-${g + 1}.png`, out)), fullPage: true })
  }
}

const pairs = items.filter((it) => it.text).flatMap((it) =>
  (it.type === 'harf' ? POSITIONS : ['basta']).map((p) => ({ id: it.id, p, asked: promptShape(it.text, p).text, right: shapeAt(it.text, p) })))
const page = await browser.newPage()
await page.setContent(`<style>@font-face{font-family:K;src:url(data:font/ttf;base64,${font})}</style><b style="font-family:K">.</b>`)
const ratios = await page.evaluate(async (list) => {
  await document.fonts.load('100px K')
  const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 400 })
  const context = canvas.getContext('2d', { willReadFrequently: true })
  /** Mürekkebin sıkı kutusu ve noktaları: konum farkı fark sayılmasın. */
  const draw = (text) => {
    context.clearRect(0, 0, 400, 400)
    context.direction = 'rtl'
    context.font = '100px K'
    context.textAlign = 'center'
    context.fillText(text, 200, 220)
    const { data } = context.getImageData(0, 0, 400, 400)
    const on = []
    for (let i = 0; i < 160000; i++) if (data[i * 4 + 3] > 127) on.push([i % 400, Math.floor(i / 400)])
    const x = Math.min(...on.map((a) => a[0]))
    const y = Math.min(...on.map((a) => a[1]))
    return new Set(on.map(([a, b]) => `${a - x},${b - y}`))
  }
  return list.map(({ asked, right }) => {
    const [a, b] = [draw(asked), draw(right)]
    const common = [...a].filter((k) => b.has(k)).length
    return 1 - common / (a.size + b.size - common)
  })
}, pairs)
await browser.close()
const ranked = pairs.map((x, i) => ({ ...x, d: ratios[i] })).sort((a, b) => a.d - b.d)
console.log(`Denetlenen soru: ${ranked.length}. En yakın biçimler (fark oranı):`)
for (const x of ranked.slice(0, 8)) console.log(`  ${x.id} ${x.p}: %${Math.round(x.d * 100)}`)
const same = ranked.filter((x) => x.d < 0.05)
console.log(`Aynı görünen: ${same.length}`)
process.exit(same.length ? 1 : 0)
