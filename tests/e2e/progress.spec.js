import { expect, openSurah, records, silentWav, test } from './fixtures'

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

test('kesintisiz tilavette çalarken çıkılsa da yer korunur', async ({ page, context }) => {
  // Tarayıcı ancak parça (Range) isteğine yanıt veren kaynakta ileri sarabilir.
  const wav = silentWav(20)
  await context.route('**/*.mp3', (route) => {
    const from = Number(route.request().headers().range?.match(/bytes=(\d+)-/)?.[1] ?? 0)
    return route.fulfill({
      status: 206,
      contentType: 'audio/wav',
      headers: {
        'access-control-allow-origin': '*',
        'accept-ranges': 'bytes',
        'content-range': `bytes ${from}-${wav.length - 1}/${wav.length}`,
      },
      body: wav.subarray(from),
    })
  })
  await seed(page, 'quran-app:prefs', { recitationMode: 'continuous' })
  await seed(page, 'quran-app:progress', { 67: { mealTime: 40 } })
  await page.reload()
  await openSurah(page, 'Mülk')
  await page.getByRole('button', { name: 'Oynat', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: '← Sureler' }).click()
  const saved = JSON.parse((await records(page))['quran-app:progress'])[67]
  expect(saved).toMatchObject({ mealTime: 40, contReciter: 7 })
  expect(saved.contTime).toBeGreaterThan(0.5)

  await openSurah(page, 'Mülk')
  await expect
    .poll(() => page.locator('audio').evaluate((a) => a.currentTime))
    .toBeCloseTo(saved.contTime, 1)
})

test('kesintisiz tilavet bitince silinen yer geri gelmez', async ({ page }) => {
  await seed(page, 'quran-app:prefs', { recitationMode: 'continuous' })
  await seed(page, 'quran-app:progress', { 67: { mealTime: 40 } })
  await page.reload()
  await openSurah(page, 'Mülk')
  await page.getByRole('button', { name: 'Oynat', exact: true }).click()
  await expect.poll(async () => (await records(page))['quran-app:completed-dates']).toBeTruthy()
  await page.getByRole('button', { name: '← Sureler' }).click()
  expect(JSON.parse((await records(page))['quran-app:progress'])[67]).toEqual({ mealTime: 40 })
})
