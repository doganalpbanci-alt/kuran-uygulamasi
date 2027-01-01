// Sure okuma ekranını telefon boyutunda, açık ve koyu temada gösterir:
//
//   npm run build && node scripts/screenshot-sure.mjs [paket.json]
//
// Görüntüler .cache/goruntu/sure/ altına yazılır; gerçek metin içerdikleri için depoya girmez. Paketin onayı
// yalnızca bu tarayıcıda taklit edilir, ses çalınmaz. 55 ayetin hepsinde taşma ve işaret sayısı da denetlenir.
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from '@playwright/test'
import { preview } from 'vite'
import { KEY, evening, manifestFor, recordAfter } from '../tests/e2e/learn-fixture.js'

const cache = new URL('../.cache/', import.meta.url)
const file = process.argv[2] ?? new URL(`paket/${(await readdir(new URL('paket/', cache))).find((f) => f.endsWith('.json'))}`, cache)
const pack = await readFile(file, 'utf8')
const data = JSON.parse(await readFile(new URL('../src/data/ilk-sureler.json', import.meta.url), 'utf8'))
const out = new URL('goruntu/sure/', cache)
await mkdir(out, { recursive: true })
const server = await preview({ preview: { port: 4177, strictPort: true } })
const browser = await chromium.launch()
const surahs = [...new Set(Object.keys(data.verses).map((k) => k.split(':')[0]))]

async function shoot(theme) {
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', colorScheme: theme })
  await context.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(pack) }))
  const page = await context.newPage()
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(250)
    await page.screenshot({ path: fileURLToPath(new URL(`${theme}-${name}.png`, out)), fullPage: true })
  }
  await page.clock.setFixedTime(evening(40))
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(([key, value]) => {
    localStorage.setItem('quran-app:prefs', '{"learnEnabled":true}')
    localStorage.setItem(key, value)
  }, [KEY, recordAfter(40, pack)])
  await page.reload()
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'paket.json', mimeType: 'application/json', buffer: Buffer.from(pack) })
  await page.getByText('Metin paketi yüklendi.').waitFor()
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await shot('0-ogren')
  await page.getByRole('button', { name: 'Sure oku' }).click()
  await shot('1-liste')
  let marks = 0
  const wide = []
  for (const [n, surah] of surahs.entries()) {
    await page.getByRole('listitem').nth(n).getByRole('button').click()
    const verses = Object.keys(data.verses).filter((k) => k.startsWith(`${surah}:`))
    for (const [i, key] of verses.entries()) {
      await page.locator(`[data-verse="${key}"]`).waitFor()
      marks += new Set(await page.locator('[data-verse] button').evaluateAll((l) => l.flatMap((b) => b.dataset.places.split(',').filter(Boolean)))).size
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(key)
      if (['1:1', '1:7', '105:4', '106:4', '107:4', '109:1', '112:4'].includes(key)) await shot(`2-${key.replace(':', '-')}`)
      if (key === '106:4') {
        await page.locator('[data-verse] button').nth(2).click()
        await shot('3-kelime')
        await page.getByRole('button', { name: '4. Kendin' }).click()
        await page.getByRole('button', { name: '● Kendini kaydet' }).click()
        await shot('4-kayit')
        await page.getByRole('button', { name: 'Ayete dön' }).click()
      }
      if (i < verses.length - 1) await page.getByRole('button', { name: 'Sonraki ›' }).click()
    }
    await page.getByRole('button', { name: '← Geri' }).click()
  }
  console.log(`${theme}: işaretli yer ${marks}, taşan ayet ${wide.length} ${wide.join(', ')}`)
  await context.close()
}
try {
  await Promise.all([shoot('light'), shoot('dark')])
} finally {
  await browser.close()
  await server.close()
}
console.log(fileURLToPath(out))
