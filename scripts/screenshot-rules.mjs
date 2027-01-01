// 2. ve 3. basamağın 28 kural dersini telefon boyutunda, açık ve koyu temada gösterir:
//
//   npm run build && node scripts/screenshot-rules.mjs [paket.json] [--yalniz=goruntu|bicim]
//
// Her kural için: tanıtım, soru, yanıttan sonra heceler. Görüntüler ve hepsinin
// yan yana durduğu sayfalar .cache/goruntu/kural/ altına yazılır; gerçek metin
// içerdikleri için depoya girmez. Paketin onayı yalnızca bu tarayıcıda taklit edilir.
// Ayrıca gizlenen öge, renklendirmenin harf biçimini değiştirip değiştirmediği ve ekrana sığmayan kelime denetlenir.
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from '@playwright/test'
import { preview } from 'vite'
import { openContent } from '../src/lib/learn/content.js'
import { paintRoom, spanOf, spanSize } from '../src/lib/learn/rules.js'
import { KEY, content, evening, lessonOf, manifestFor, recordAtRule } from '../tests/e2e/learn-fixture.js'

const cache = new URL('../.cache/', import.meta.url)
const file = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL(`paket/${(await readdir(new URL('paket/', cache))).find((f) => f.endsWith('.json'))}`, cache)
const pack = await readFile(file, 'utf8')
const open = openContent(content, JSON.parse(pack))
console.log(`Gizlenen öge: ${open.rejected.length}`)
const SURAHS = JSON.parse(await readFile(new URL('../src/data/ilk-sureler.json', import.meta.url), 'utf8'))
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

const SIZES = [72, 60, 48, 36, 30, 24, 20] // LearnWord.jsx'teki yazı boyları, piksel
const ROOM = 412 - 40 // Pixel 7 genişliği, ekranın iki yan boşluğu çıkınca
/**
 * Boyama harflerin biçimini değiştiriyor mu? Her kelime düz renkle ve ekrandaki gibi yazının
 * içinden geçen boyayla, ikisi de siyah çizilip nokta nokta karşılaştırılır (1-2 nokta, kenar yumuşatmasıdır).
 */
async function compareShapes(part, of) {
  const page = await browser.newPage({ viewport: { width: 900, height: 320 } })
  await page.goto(server.resolvedUrls.local[0])
  const data = JSON.parse(pack)
  const spans = content.items.filter((it) => it.stage > 1)
    .flatMap((it) => [...(it.examples ?? [it.ref]), ...(it.contrast ?? [])].map((ref) => spanOf(it, ref, data)))
    // Sure ekranının kelimeleri de aynı bileşenle boyanır.
    .concat(Object.keys(SURAHS.verses).flatMap((key) => data.verses[key].map((u, i) => ({ text: u.trim(), clip: `${key}:${i + 1}`, from: i, to: i }))))
    .filter((_, i) => i % of === part)
  const draw = (text, size, painted) => page.evaluate(async ({ text, size, painted, top, bottom, side }) => {
    const style = `display:inline-block;white-space:nowrap;padding:${top}em ${side}em ${bottom}em;font:${size}px/1.9 'Turkiye Mushafi';`
      + (painted ? 'color:transparent;background:linear-gradient(to right,#000 0 90px,#000 90px) text' : 'color:#000')
    document.body.innerHTML = `<div style="background:#fff;padding:20px;width:max-content"><span lang="ar" dir="rtl" style="${style}"></span></div>`
    document.querySelector('span').textContent = text
    await document.fonts.load(`${size}px 'Turkiye Mushafi'`, text)
    return document.querySelector('span').getBoundingClientRect().width
  }, { text, size, painted, ...paintRoom(text) })
  const wide = []
  const changed = []
  for (const span of spans) {
    const shots = []
    const ref = span.clip
    const size = SIZES[spanSize(span)]
    for (const painted of [false, true]) {
      const width = await draw(span.text, size, painted)
      if (!painted && width > ROOM && span.to - span.from < 2) wide.push(`${ref} (${Math.round(width)})`)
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
    if (pixels > 2) changed.push(`${ref} (${pixels})`)
  }
  return { changed, wide, count: spans.length }
}

const only = process.argv.find((a) => a.startsWith('--yalniz='))?.slice(9)
try {
  const parts = only === 'goruntu' ? [] : Promise.all([0, 1, 2, 3].map((i) => compareShapes(i, 4)))
  await Promise.all([...(only === 'bicim' ? [] : [shoot('light'), shoot('dark')]), parts])
  const all = await parts
  if (all.length) {
    const changed = all.flatMap((p) => p.changed)
    const wide = all.flatMap((p) => p.wide)
    console.log(`Boyanınca biçimi değişen kelime ya da bölüm: ${changed.length} / ${all.reduce((n, p) => n + p.count, 0)}${changed.length ? `: ${changed.join(', ')}` : ''}`)
    console.log(`Ekrana sığmayan: ${wide.length}${wide.length ? `: ${wide.join(', ')}` : ''}`)
  }
} finally {
  await browser.close()
  await server.close()
}
