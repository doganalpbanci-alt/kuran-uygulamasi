// Yereldeki metin paketini gerçek uygulamada, telefon boyutunda gösterir:
//
//   npm run build && node scripts/screenshot-package.mjs [paket.json]
//
// Paket verilmezse .cache/paket/kuran-metin-paketi.json kullanılır. Görüntüler
// .cache/goruntu/ altına yazılır; Diyanet metni içerdikleri için depoya girmez.
// Paketin onayı yalnızca bu tarayıcıda taklit edilir; src/data/packages.json
// değişmez.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from '@playwright/test'
import { preview } from 'vite'
import { sha256 } from './lib/sources.mjs'

const file = process.argv[2] ?? fileURLToPath(new URL('../.cache/paket/kuran-metin-paketi.json', import.meta.url))
const pack = await readFile(file, 'utf8')
const out = new URL('../.cache/goruntu/', import.meta.url)
await mkdir(out, { recursive: true })

const server = await preview({ preview: { port: 4174, strictPort: true } })
const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    locale: 'tr-TR',
    serviceWorkers: 'block',
  })
  await context.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await context.route('**/assets/packages-*.json', (route) =>
    route.fulfill({ json: { metin: { version: JSON.parse(pack).version, sha256: sha256(pack) } } }),
  )
  const page = await context.newPage()
  await page.goto(server.resolvedUrls.local[0])
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await page.getByLabel('Metin paketi seç').setInputFiles(file)
  await page.getByText('Metin paketi yüklendi.').waitFor()
  await page.getByRole('button', { name: '← Geri' }).click()
  for (const [name, slug] of [['Fatiha', 'fatiha'], ['Bakara', 'bakara']]) {
    await page.getByRole('heading', { name, exact: true }).first().click()
    await page.locator('p[lang="ar"]').nth(3).waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const path = fileURLToPath(new URL(`${slug}.png`, out))
    await page.screenshot({ path })
    console.log(path)
    await page.getByRole('button', { name: '← Sureler' }).click()
  }
} finally {
  await browser.close()
  await server.close()
}
