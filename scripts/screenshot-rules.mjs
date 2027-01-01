// 2. basamağın 15 kural dersini telefon boyutunda, açık ve koyu temada gösterir:
//
//   npm run build && node scripts/screenshot-rules.mjs [paket.json]
//
// Her kural için: tanıtım, soru, yanıttan sonra heceler. Görüntüler ve hepsinin
// yan yana durduğu sayfalar .cache/goruntu/kural/ altına yazılır; gerçek metin
// içerdikleri için depoya girmez. Paketin onayı yalnızca bu tarayıcıda taklit edilir.
// Ayrıca gizlenen öge ve renklendirmenin harf biçimini değiştirip değiştirmediği denetlenir.
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from '@playwright/test'
import { preview } from 'vite'
import { openContent, wordText } from '../src/lib/learn/content.js'
import { KEY, content, evening, lessonOf, manifestFor, recordAtRule } from '../tests/e2e/learn-fixture.js'

const cache = new URL('../.cache/', import.meta.url)
const file = process.argv[2] ?? new URL(`paket/${(await readdir(new URL('paket/', cache))).find((f) => f.endsWith('.json'))}`, cache)
const pack = await readFile(file, 'utf8')
const open = openContent(content, JSON.parse(pack))
console.log(`Gizlenen öge: ${open.rejected.length}`)
const rules = content.items.filter((it) => it.type === 'kural')

const out = new URL('goruntu/kural/', cache)
await mkdir(out, { recursive: true })
const server = await preview({ preview: { port: 4176, strictPort: true } })
const browser = await chromium.launch()

async function shoot(theme) {
  const context = await browser.newContext({
    ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', colorScheme: theme,
  })
  await context.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(pack) }))
  const page = await context.newPage()
  const shots = []
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(350)
    const path = fileURLToPath(new URL(`${theme}-${name}.png`, out))
    await page.screenshot({ path })
    shots.push(path)
  }
  await page.clock.setFixedTime(evening(0))
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(() => localStorage.setItem('quran-app:prefs', '{"learnEnabled":true}'))
  await page.reload()
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'paket.json', mimeType: 'application/json', buffer: Buffer.from(pack) })
  await page.getByText('Metin paketi yüklendi.').waitFor()
  for (const [n, rule] of rules.entries()) {
    const { day, record } = recordAtRule(rule.id, pack)
    await page.clock.setFixedTime(evening(day))
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, record])
    await page.reload()
    await page.getByRole('button', { name: /^Öğren/ }).click()
    await page.getByRole('button', { name: /^Derse devam et/ }).click()
    const name = `${String(n + 1).padStart(2, '0')}-${rule.id.slice(6)}`
    await page.getByRole('heading', { name: rule.title }).waitFor()
    await shot(`${name}-1`)
    await page.getByRole('button', { name: 'Devam', exact: true }).click()
    await shot(`${name}-2`)
    const check = page.getByRole('button', { name: 'Kontrol et' })
    if (await check.count()) await check.click()
    else await page.locator('[data-option]').last().click()
    await shot(`${name}-3`)
    if (!(await lessonOf(page))) throw new Error(`${rule.id}: ders sürmüyor`)
  }
  // Yan yana sayfalar: bir satırda bir kural.
  const sheet = await context.newPage()
  await sheet.setViewportSize({ width: 1260, height: 900 })
  for (let i = 0; i < shots.length; i += 9) {
    const images = await Promise.all(shots.slice(i, i + 9).map(async (p) => `<img width="412" src="data:image/png;base64,${(await readFile(p)).toString('base64')}">`))
    await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,412px);gap:8px;background:#888">${images.join('')}`)
    const path = fileURLToPath(new URL(`sayfa-${theme}-${i / 9 + 1}.png`, out))
    await sheet.screenshot({ path, fullPage: true, scale: 'css' })
    console.log(path)
  }
  await context.close()
}

/**
 * Boyama harflerin biçimini değiştiriyor mu? Her kelime düz renkle ve ekrandaki gibi yazının
 * içinden geçen boyayla, ikisi de siyah çizilip nokta nokta karşılaştırılır.
 */
async function compareShapes(part, of) {
  const page = await browser.newPage({ viewport: { width: 700, height: 300 } })
  await page.goto(server.resolvedUrls.local[0])
  const data = JSON.parse(pack)
  const refs = content.items.filter((it) => it.stage === 2).flatMap((it) => it.examples ?? it.ref).filter((_, i) => i % of === part)
  const draw = (text, painted) => page.evaluate(async ({ text, painted }) => {
    const style = "display:inline-block;padding:.3em .25em .35em;font:72px/1.9 'Turkiye Mushafi';"
      + (painted ? 'color:transparent;background:linear-gradient(to right,#000 0 90px,#000 90px) text' : 'color:#000')
    document.body.innerHTML = `<div style="background:#fff;padding:20px"><span lang="ar" dir="rtl" style="${style}"></span></div>`
    document.querySelector('span').textContent = text
    await document.fonts.load("72px 'Turkiye Mushafi'", text)
  }, { text, painted })
  const changed = []
  for (const ref of refs) {
    const shots = []
    for (const painted of [false, true]) {
      await draw(wordText(data, ref), painted)
      shots.push((await page.screenshot()).toString('base64'))
    }
    const pixels = await page.evaluate(async (list) => {
      const [x, y] = await Promise.all(list.map(async (png) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
        const c = new OffscreenCanvas(img.width, img.height).getContext('2d')
        c.drawImage(img, 0, 0)
        return c.getImageData(0, 0, img.width, img.height).data
      }))
      return x.reduce((n, v, i) => n + (i % 4 === 0 && Math.abs(v - y[i]) > 64 ? 1 : 0), 0)
    }, shots)
    if (pixels) changed.push(`${ref} (${pixels})`)
  }
  return { changed, count: refs.length }
}

try {
  const parts = Promise.all([0, 1, 2].map((i) => compareShapes(i, 3)))
  await Promise.all([shoot('light'), shoot('dark'), parts])
  const changed = (await parts).flatMap((p) => p.changed)
  console.log(`Boyanınca biçimi değişen kelime: ${changed.length} / ${(await parts).reduce((n, p) => n + p.count, 0)}${changed.length ? `: ${changed.join(', ')}` : ''}`)
} finally {
  await browser.close()
  await server.close()
}
