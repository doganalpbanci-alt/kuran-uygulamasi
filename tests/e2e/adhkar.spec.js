import { expect, records, test } from './fixtures'

const openDaily = async (page) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Günlük okumalar' }).click()
}
const progress = (page) => page.getByRole('status')

test('sabah duaları sayılır, akşamla karışmaz ve sayfa yenilenince kalır', async ({ page }) => {
  await openDaily(page)
  await page.getByRole('button', { name: 'Sabah Duaları' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sabah Duaları' })).toBeVisible()
  await expect(progress(page)).toHaveText('0 / 16')

  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^Korunma Duası: okudum/ }).click()
  await expect(page.getByRole('button', { name: 'Korunma Duası: tamamlandı' })).toBeDisabled()
  await expect(progress(page)).toHaveText('1 / 16')

  await page.getByRole('button', { name: 'Akşam', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Akşam Duaları' })).toBeVisible()
  await expect(progress(page)).toHaveText('0 / 15')
  await expect(page.getByText(/^Emseynâ ve emse'l-mülkü/)).toBeVisible()
  await expect(page.getByText(/^Asbahnâ/)).toHaveCount(0)

  await openDaily(page)
  await page.getByRole('button', { name: 'Sabah Duaları' }).click()
  await expect(progress(page)).toHaveText('1 / 16')
  expect(JSON.parse((await records(page))['quran-app:adhkar']).sabah).toEqual({ 'korunma-duasi': 3 })

  await page.getByRole('button', { name: 'Korunma Duası: sayacı sıfırla' }).click()
  await expect(progress(page)).toHaveText('0 / 16')

  await page.getByRole('heading', { name: 'Rıza Duası' }).scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: '← Geri' }).click()
  await expect(page.getByRole('button', { name: 'Sabah Duaları' })).toBeInViewport()
})

test("Kur'an bölümü okuma ekranında açılır ve aynı karta dönülür", async ({ page }) => {
  await openDaily(page)
  await page.getByRole('button', { name: 'Akşam Duaları' }).click()
  await page.getByRole('button', { name: 'Âmenerrasûlü oku →' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Âmenerrasûlü' })).toBeVisible()
  await page.getByRole('button', { name: '← Sureler' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Akşam Duaları' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Âmenerrasûlü oku →' })).toBeInViewport()
})

test('iki lafzı olan dua ayrıntıda ikisini de gösterir', async ({ page }) => {
  await openDaily(page)
  await page.getByRole('tab', { name: 'Dualar' }).click()
  await page.getByRole('heading', { name: '"Allahümme bike" Duası' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Akşam' })).toBeVisible()
  await expect(page.getByText(/ileyke'n-nüşûr/)).toBeVisible()
  await expect(page.getByText(/ileyke'l-masîr/)).toBeVisible()
})
