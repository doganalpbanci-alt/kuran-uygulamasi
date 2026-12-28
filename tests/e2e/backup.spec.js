import { readFile } from 'node:fs/promises'
import { card, expect, openSettings, openSurah, records, test } from './fixtures'

const upload = (page, name, text) =>
  page
    .getByLabel('Yedek dosyası seç')
    .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })

/** Uygulamanın kendi düğmeleriyle kayıt oluşturur, bir de gelecekteki bir anahtar ekler. */
async function fillRecords(page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'İhlas işaretlenenlere ekle' }).click()
  await openSurah(page, 'İhlas')
  await page.getByRole('button', { name: '3. ayete yer imi koy' }).click()
  await page.getByRole('button', { name: 'Sonraki ayet' }).click()
  await page.getByRole('button', { name: 'Okudum olarak işaretle' }).click()
  await page.getByRole('button', { name: '← Sureler' }).click()
  await openSettings(page)
  await page.getByRole('button', { name: 'En Büyük' }).click()
  await page.evaluate(() => localStorage.setItem('quran-app:learn-progress', '{"elif":3}'))
}

async function backup(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Yedekle', exact: true }).click(),
  ])
  await expect(page.getByRole('status')).toContainText('indiriliyor')
  expect(download.suggestedFilename()).toMatch(/^kuran-yedek-\d{4}-\d\d-\d\d\.json$/)
  return readFile(await download.path(), 'utf8')
}

test('yedek boş bir profile yüklenince kayıtlar birebir aynıdır', async ({ page, browser }) => {
  await fillRecords(page)
  await expect(page.getByText('Henüz yedek alınmadı. Yeni bir yedek almak iyi olur.')).toBeVisible()
  const text = await backup(page)
  await expect(page.getByText(/^Son yedek: .*\.$/)).toBeVisible()
  const source = await records(page)
  expect(Object.keys(source)).toEqual(
    expect.arrayContaining(
      ['favorites', 'bookmarks', 'completed-dates', 'last-read-per-surah', 'progress', 'prefs',
        'learn-progress', 'last-backup'].map((k) => `quran-app:${k}`),
    ),
  )

  const context = await browser.newContext()
  const fresh = await context.newPage()
  await fresh.goto('./')
  expect(await records(fresh)).toEqual({})
  await openSettings(fresh)
  await upload(fresh, 'yedek.json', text)

  await expect(fresh.getByRole('row', { name: 'Rutin öğesi 0 değişmez' })).toBeVisible()
  // Onaydan önce hiçbir şey yazılmaz.
  await expect(fresh.getByRole('row', { name: 'Yer işareti 0 1' })).toBeVisible()
  expect(await records(fresh)).toEqual({})
  await fresh.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(fresh.getByRole('status')).toHaveText('Kayıtların geri yüklendi.')
  expect(await records(fresh)).toEqual(source)

  // Ekranlar da yeni kayıtları gösterir.
  await expect(fresh.getByRole('button', { name: 'En Büyük' })).toHaveAttribute('aria-pressed', 'true')
  await fresh.getByRole('button', { name: '← Geri' }).click()
  await expect(card(fresh, 'İhlas')).toContainText('Bugün okundu')
  await expect(fresh.getByRole('button', { name: 'İhlas işaretlenenlerden çıkar' })).toBeVisible()
  await context.close()
})

test('bozuk, yabancı ve yeni sürüm dosyalar kayıtlara dokunmaz', async ({ page }) => {
  await fillRecords(page)
  const text = await backup(page)
  const before = await records(page)
  const newer = JSON.stringify({ ...JSON.parse(text), version: 99 })

  for (const [content, message] of [
    [text.slice(0, -40), 'bozuk ya da yarım'],
    ['{"baska":"dosya"}', 'bu uygulamanın yedeği değil'],
    [newer, 'daha yeni bir sürümüyle'],
  ]) {
    await upload(page, 'dosya.json', content)
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(page.getByRole('button', { name: 'Bu yedeği yükle' })).toHaveCount(0)
    expect(await records(page)).toEqual(before)
  }
})

test('vazgeçince kayıtlar değişmez', async ({ page }) => {
  await fillRecords(page)
  const text = await backup(page)
  await page.getByRole('button', { name: 'Küçük', exact: true }).click()
  const before = await records(page)
  await upload(page, 'yedek.json', text)
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await expect(page.getByRole('button', { name: 'Bu yedeği yükle' })).toHaveCount(0)
  expect(await records(page)).toEqual(before)
})

test('yeni cihazda bildirim izni yoksa hatırlatma çalışıyormuş gibi görünmez', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { get: () => 'default' })
  })
  await page.goto('./')
  const note = page.getByText('Bu cihazda bildirim izni henüz verilmedi')
  await openSettings(page)
  await expect(note).toHaveCount(0)
  await page.evaluate(() => localStorage.setItem('quran-app:prefs', '{"reminderEnabled":true}'))
  const text = await backup(page)
  await page.evaluate(() => localStorage.removeItem('quran-app:prefs'))
  await upload(page, 'yedek.json', text)
  await page.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(note).toBeVisible()
})
