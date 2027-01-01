// Ders ekranını telefon boyutunda, açık ve koyu temada gösterir:
//
//   npm run build && node scripts/screenshot-learn.mjs [paket.json]
//
// Paket verilmezse kelimeler uydurmadır. Görüntüler .cache/goruntu/ogren/
// altına yazılır; gerçek paketle Diyanet metni içerdikleri için depoya girmez.
// Paketin hangi ders kelimelerini karşıladığı da yazılır.
// Paketin onayı yalnızca bu tarayıcıda taklit edilir.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from '@playwright/test'
import { preview } from 'vite'
import { openContent } from '../src/lib/learn/content.js'
import { toWav } from '../src/lib/learn/teacher.js'
import { RATE, plan, render } from '../tests/data/ton-kaydi.js'
import { KEY, PACK, content, doStep, evening, lessonOf, manifestFor, recordAfter } from '../tests/e2e/learn-fixture.js'

const pack = process.argv[2] ? await readFile(process.argv[2], 'utf8') : PACK
const { rejected } = openContent(content, JSON.parse(pack))
console.log(rejected.length ? `Pakette gizlenen ders kelimeleri: ${rejected.join(', ')}` : 'Bütün ders kelimeleri pakette var.')

const out = new URL('../.cache/goruntu/ogren/', import.meta.url)
await mkdir(out, { recursive: true })
const server = await preview({ preview: { port: 4175, strictPort: true } })
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
// Hoca kaydı yerine tonlar; gerçek ses kullanılmaz.
const sound = (list) => ({ name: 'kayit.wav', mimeType: 'audio/wav', buffer: Buffer.from(toWav(render(list), RATE)) })

async function shoot(theme) {
  const context = await browser.newContext({
    ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', colorScheme: theme, permissions: ['microphone'],
  })
  await context.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(pack) }))
  const page = await context.newPage()
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    const path = fileURLToPath(new URL(`${theme}-${name}.png`, out))
    await page.screenshot({ path })
    console.log(path)
  }
  const openWith = async (day, record) => {
    await page.clock.setFixedTime(evening(day))
    await page.goto(server.resolvedUrls.local[0])
    await page.evaluate(([key, value]) => {
      localStorage.setItem('quran-app:prefs', '{"learnEnabled":true}')
      if (value) localStorage.setItem(key, value)
    }, [KEY, record])
    await page.reload()
  }
  const begin = () => page.getByRole('button', { name: /^Derse başla/ }).click()

  await openWith(0)
  await shot('1-ana-ekran')
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await shot('2-baslangic')
  await begin()
  await shot('3-yeni-harf')
  while ((await lessonOf(page)).steps[(await lessonOf(page)).at].k === 'tanit') await doStep(page)
  await shot('4-soru')
  const { steps, at } = await lessonOf(page)
  await page.locator(`[data-option]:not([data-option="${steps[at].i}"])`).first().click()
  await shot('5-yanlis')
  await page.getByRole('button', { name: 'Hata bildir' }).click()
  await shot('6-hata-bildir')

  // Hece tanıtımı, sonra hoca kaydı: yükleme, onay, düzeltme, sesli soru, kendi kaydı.
  await openWith(2, recordAfter(2, pack))
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await begin()
  await shot('11-yeni-hece')
  await page.getByRole('button', { name: '← Ara ver' }).click()
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await page.getByRole('button', { name: 'Öğren seslerini aç' }).click()
  await shot('12-ses-bos')
  const broken = plan({ gap: 900, vary: 0.05 })
  broken.splice(7, 1)
  await page.getByLabel('Hoca kaydını seç').setInputFiles(sound(broken))
  await page.getByRole('button', { name: /^Satır 2,/ }).click()
  await page.locator('[data-sound="9"]').click()
  await shot('13-ses-duzelt')
  await page.getByRole('button', { name: '← Satırlar' }).click()
  await page.getByLabel('Hoca kaydını seç').setInputFiles(sound(plan({ gap: 900, vary: 0.05 })))
  await page.getByText('Kayıt bölündü').waitFor()
  await page.getByRole('button', { name: /^Satır 23,/ }).click()
  await page.getByText('3. ses').waitFor()
  await shot('14-ses-onay')
  await page.getByRole('button', { name: 'Evet, 23' }).click()
  await page.getByRole('button', { name: '← Satırlar' }).click()
  await shot('15-ses-liste')
  await page.getByRole('button', { name: 'Hocaya dinlet' }).click()
  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await page.getByRole('button', { name: 'Dosyayı indir' }).click()
  await page.getByRole('button', { name: 'Satır 23 yanlış' }).waitFor()
  await shot('21-hoca-yanit')
  await page.getByRole('button', { name: 'Hocanın yanıtını kaydet' }).click()
  await shot('22-hoca-onay')
  await page.getByRole('button', { name: 'Evet, hoca dinledi' }).click()
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse devam et/ }).click()
  await page.getByRole('button', { name: 'Dinle', exact: false }).first().waitFor()
  await shot('16-hece-sesli')
  while ((await lessonOf(page)).steps[(await lessonOf(page)).at].k === 'tanit') await doStep(page)
  await shot('17-sesli-soru')
  await page.locator('[data-option="hece-0644-064E"]').click()
  await shot('18-sesli-dogru')
  await page.getByRole('button', { name: 'Kendini kaydet' }).click()
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: 'Kaydı bitir' }).click()
  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await page.getByRole('button', { name: 'Kaydı indir' }).waitFor()
  await shot('19-kendi-kaydi')
  await page.getByRole('button', { name: 'Kaydı indir' }).click()
  await page.getByRole('button', { name: 'Derse dön' }).click()
  await page.getByRole('button', { name: '← Ara ver' }).click()
  await shot('20-gonderilenler')

  await openWith(6, recordAfter(6, pack, true))
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'paket.json', mimeType: 'application/json', buffer: Buffer.from(pack) })
  await page.getByText('Metin paketi yüklendi.').waitFor()
  await page.getByLabel('Öğren (deneme)').scrollIntoViewIfNeeded()
  await shot('7-ayar')
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse devam et/ }).click()
  await shot('8-kelime')
  while ((await lessonOf(page)).steps[(await lessonOf(page)).at].k !== 'dinle') await doStep(page)
  await shot('9-dinleme')
  await doStep(page)
  await shot('10-bitti')
  await context.close()
}

try {
  await Promise.all([shoot('light'), shoot('dark')])
} finally {
  await browser.close()
  await server.close()
}
