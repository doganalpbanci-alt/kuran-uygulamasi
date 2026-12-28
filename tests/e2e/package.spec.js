import { createHash } from 'node:crypto'
import { expect, openSettings, openSurah, records, surahData, test } from './fixtures'

const SURAH = 112
const verses = surahData(SURAH)

/**
 * Uydurma paket: kelime sayıları gerçek, metin ayet değildir (gerçek Diyanet
 * metni depoya girmez). Bir kelime iki parçaya ayrılmış, iki kelime de
 * bitişik yazılmıştır; gerçek pakette ikisi de vardır.
 */
function fakePackage(mark = '') {
  const units = (n, tag) => {
    const list = Array.from({ length: n }, (_, i) => `ب${tag}د${'َ'.repeat(i % 2)} `)
    list[0] = 'یَا بَدَ '
    if (n > 2) list[1] = 'ذُو'
    list[n - 1] = list[n - 1].trimEnd() + mark
    return list
  }
  const data = {
    type: 'quran-app-package', kind: 'metin', format: 1, version: '2026-01-02', source: 'uydurma',
    verses: Object.fromEntries(
      verses.map((v) => [
        v.verse_number ? `${SURAH}:${v.verse_number}` : '1:1',
        units(v.arabic_words.length, ['س', 'ش', 'ص', 'ض', 'ط'][v.verse_number]),
      ]),
    ),
  }
  return JSON.stringify(data)
}
const PACK = fakePackage()
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

/** Yayımlanan paket listesinin yerine testinkini koyar. */
const approve = (context, text, version = '2026-01-02') =>
  context.route('**/assets/packages-*.json', (route) =>
    route.fulfill({ json: { metin: text && { version, sha256: sha256(text) } } }),
  )

const upload = (page, text) =>
  page
    .getByLabel('Metin paketi seç')
    .setInputFiles({ name: 'paket.json', mimeType: 'application/json', buffer: Buffer.from(text) })

const shown = async (page) =>
  (await page.locator('p[lang="ar"]').allTextContents()).map((t) => t.trim())
const turkish = (text) => Object.values(JSON.parse(text).verses).map((u) => u.join(''))
const medina = verses.map((v) => v.arabic_words.join(' '))

async function install(page, text = PACK) {
  await openSettings(page)
  await upload(page, text)
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
}
const home = (page) => page.getByRole('button', { name: '← Geri' }).click()

test('paket yüklenince Türkiye yazımı varsayılan, Medine seçenektir', async ({ page, context }) => {
  await approve(context, PACK)
  await page.goto('./')
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(medina)
  await page.getByRole('button', { name: '← Sureler' }).click()

  await install(page)
  await page.reload()
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(turkish(PACK))
  const font = await page.locator('p[lang="ar"]').first().evaluate(async (el) => {
    await document.fonts.ready
    return [getComputedStyle(el).fontFamily, document.fonts.check('24px "Turkiye Mushafi"')]
  })
  expect(font).toEqual([expect.stringContaining('Turkiye Mushafi'), true])

  await page.getByRole('button', { name: '← Sureler' }).click()
  await openSettings(page)
  await page.getByRole('button', { name: /^Medine yazımı/ }).click()
  await home(page)
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(medina)
})

test('tek harekesi değişen, onaysız ya da yabancı dosya yüklenmez', async ({ page, context }) => {
  await approve(context, PACK)
  await page.goto('./')
  await openSettings(page)
  const alert = page.getByRole('alert')
  const changed = PACK.replace('یَا', 'یِا')
  expect(changed).not.toBe(PACK)
  await upload(page, changed)
  await expect(alert).toContainText('onaylı sürümle aynı değil')
  await upload(page, '{"baska":1}')
  await expect(alert).toContainText('uygulamanın paketi değil')
  await expect(page.getByRole('button', { name: 'Metin paketini yükle' })).toBeVisible()
  expect(Object.keys(await records(page))).not.toContain('quran-app:packages')

  // Reddedilen dosya, yüklü geçerli paketi götürmez.
  await upload(page, PACK)
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
  await upload(page, changed)
  await expect(alert).toContainText('Yüklenmedi')
  await page.reload()
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(turkish(PACK))
})

test('yayımlanan listede onaylı paket yokken hiçbir paket kabul edilmez', async ({ page, context }) => {
  await approve(context, null)
  await page.goto('./')
  await openSettings(page)
  await upload(page, PACK)
  await expect(page.getByRole('alert')).toContainText('onaylı sürümle aynı değil')
})

test('uygulama yeni paket sürümü isteyince eskisi gösterilmez', async ({ page, context }) => {
  await approve(context, PACK)
  await page.goto('./')
  await install(page)
  await context.unroute('**/assets/packages-*.json')
  const next = fakePackage('ؕ')
  await approve(context, next, '2026-02-03')
  await page.reload()
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(medina)
  await page.getByRole('button', { name: '← Sureler' }).click()
  await openSettings(page)
  await expect(page.getByText('uygulamanın bu sürümünde geçerli değil')).toBeVisible()
  await upload(page, next)
  await expect(page.getByText('Yüklü paket: 2026-02-03')).toBeVisible()
  await home(page)
  await openSurah(page, 'İhlas')
  await expect.poll(() => shown(page)).toEqual(turkish(next))
})

test('yedek paketi içermez; yeni cihazda paketin eksik olduğu söylenir', async ({ page, context, browser }) => {
  await approve(context, PACK)
  await page.goto('./')
  await install(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Yedekle', exact: true }).click(),
  ])
  const path = await download.path()

  const other = await browser.newContext({ serviceWorkers: 'block' })
  await approve(other, PACK)
  const fresh = await other.newPage()
  await fresh.goto('./')
  await openSettings(fresh)
  await expect(fresh.getByText('metin paketini yükle.')).toBeVisible()
  await fresh.getByLabel('Yedek dosyası seç').setInputFiles(path)
  await fresh.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(fresh.getByRole('status')).toContainText('Metin paketi yedekte bulunmaz')
  await expect(fresh.getByText('Metin paketi bu cihazda yüklü değil')).toBeVisible()
  await other.close()
})

test('Türkiye yazımında okunan kelimenin parçası vurgulanır', async ({ page, context }) => {
  await approve(context, PACK)
  await page.goto('./')
  await install(page)
  await home(page)
  await openSurah(page, 'İhlas')
  // Test sesi 0,6 sn sürer; vurgulanan her parça sayfanın içinde kaydedilir.
  await page.evaluate(() => {
    window.__marked = new Set()
    const look = () => {
      for (const el of document.querySelectorAll('p[lang="ar"] span[class*="bg-gold"]')) {
        window.__marked.add(el.textContent)
      }
      requestAnimationFrame(look)
    }
    look()
  })
  await page.getByRole('button', { name: '1. ayeti baştan oynat' }).click()
  await expect.poll(() => page.evaluate(() => [...window.__marked])).toContain('یَا بَدَ ')
})

test('kaynaklar ekranı her kaynağın iznini ve lisans metnini gösterir', async ({ page, request }) => {
  await page.goto('./')
  await openSettings(page)
  await page.getByRole('button', { name: 'Kaynaklar ve izinler' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Kaynaklar ve izinler' })).toBeVisible()
  const licenses = await page.getByRole('link', { name: 'Lisans metni' }).evaluateAll((l) => l.map((a) => a.href))
  expect(licenses).toHaveLength(3)
  for (const url of licenses) {
    expect(await (await request.get(url)).text()).toMatch(/GNU GENERAL PUBLIC LICENSE|SIL Open Font License|MIT License/i)
  }
  await page.getByRole('button', { name: '← Geri' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ayarlar' })).toBeVisible()
})

test.describe('çevrimdışı', () => {
  test.use({ serviceWorkers: 'allow' })

  test('eski önbellekteki sure, paket yüklenince internetsiz Türkiye yazımıyla açılır', async ({ page, context }) => {
    await approve(context, PACK)
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    // Sure, paket yokken önbelleğe girmiş olsun.
    await openSurah(page, 'İhlas')
    await expect.poll(() => shown(page)).toEqual(medina)
    await expect
      .poll(() => page.evaluate(async () => (await (await caches.open('surah-data')).keys()).length))
      .toBeGreaterThan(0)
    await page.getByRole('button', { name: '← Sureler' }).click()
    await install(page)

    await context.setOffline(true)
    await page.reload()
    await openSurah(page, 'İhlas')
    await expect.poll(() => shown(page)).toEqual(turkish(PACK))
    await context.setOffline(false)
  })
})
