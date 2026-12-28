import { expect, openSurah, records, test } from './fixtures'

const seed = (page, key, value) =>
  page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value])

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('sure kaldığı ayetten açılır', async ({ page, audioRequests }) => {
  await openSurah(page, 'Mülk')
  await page.getByRole('button', { name: '12. ayeti baştan oynat' }).click()
  await page.getByRole('button', { name: 'Duraklat' }).click()
  const label = page.getByText(/^Ayet \d+ · \d+\/31$/)
  const stopped = await label.textContent()
  expect(Number(stopped.match(/\d+/)[0])).toBeGreaterThanOrEqual(12)

  await page.reload()
  await openSurah(page, 'Mülk')
  await expect(page.getByText(stopped, { exact: true })).toBeVisible()
  audioRequests.length = 0
  await page.getByRole('button', { name: 'Oynat', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Duraklat' })).toBeVisible()
  expect(audioRequests.some((u) => u.endsWith('/001001.mp3'))).toBe(false)
})

test('eski sürümün ilerleme kaydı okunur, açmak onu bozmaz', async ({ page }) => {
  const old = { 67: { verseNumber: 9 }, 36: { verseNumber: 20 } }
  await seed(page, 'quran-app:progress', old)
  await page.reload()
  await openSurah(page, 'Mülk')
  await expect(page.getByText('Ayet 9 · 10/31')).toBeVisible()
  expect(JSON.parse((await records(page))['quran-app:progress'])).toEqual(old)
})

test('kari değişince ayet korunur', async ({ page }) => {
  await seed(page, 'quran-app:progress', { 67: { verseNumber: 9 } })
  await page.reload()
  await openSurah(page, 'Mülk')
  await expect(page.getByText('Ayet 9 · 10/31')).toBeVisible()
  await page.getByRole('button', { name: 'Kari ve meal seçimi' }).click()
  const dialog = page.getByRole('dialog', { name: 'Kari ve meal seçimi' })
  await dialog.getByRole('button', { name: /Sudais/ }).click()
  await dialog.getByRole('button', { name: 'Bitti' }).click()
  await expect(page.getByText('Ayet 9 · 10/31')).toBeVisible()
})
