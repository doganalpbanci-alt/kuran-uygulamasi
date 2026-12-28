import { card, expect, openSettings, openSurah, surahData, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('ana ekran bütün bölümleri listeler', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1, name: "Günlük Kur'an" })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(117)
})

test('arama isim, anlam ve numarayla bulur', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Sure ara' })
  for (const query of ['ihlâs', 'IHLAS', '112']) {
    await search.fill(query)
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(card(page, 'İhlas')).toBeVisible()
  }
  await search.fill('mağara')
  await expect(card(page, 'Kehf')).toBeVisible()
  await search.fill('olmayan sure')
  await expect(page.getByText('ile eşleşen sure yok')).toBeVisible()
})

test('sure üç sekmede de verideki metni gösterir', async ({ page }) => {
  const verses = surahData(112)
  await openSurah(page, 'İhlas')

  const arabic = page.locator('p[lang="ar"]')
  const expected = verses.map((v) => v.arabic_words.join(' '))
  const shown = async () => (await arabic.allTextContents()).map((t) => t.trim())

  await expect(page.getByRole('tab', { name: 'Arapça + Meal' })).toHaveAttribute('aria-selected', 'true')
  await expect.poll(shown).toEqual(expected)
  await expect(arabic.nth(1)).toBeVisible()
  await expect(page.getByText(verses[1].translations['tr-11'])).toBeVisible()

  await page.getByRole('tab', { name: 'Okunuş' }).click()
  await expect.poll(shown).toEqual(expected)
  await expect(page.getByText(verses[1].transcription, { exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'Meal', exact: true }).click()
  await expect(arabic).toHaveCount(0)
  await expect(page.getByText(verses[1].translations['tr-11'])).toBeVisible()
})

test('tilavet doğru adresten başlar ve ayet ayet ilerler', async ({ page, audioRequests }) => {
  await openSurah(page, 'İhlas')
  await expect(page.getByText('Ayet 0 · 1/5')).toBeVisible()
  // Her ayet yarım saniye sürüyor; ara konumlar yoklamayla kaçabilir, bu
  // yüzden sayfanın içinde kaydediliyor.
  await page.getByText('Ayet 0 · 1/5').evaluate((el) => {
    window.__positions = [el.textContent]
    new MutationObserver(() => {
      const text = el.textContent
      if (window.__positions.at(-1) !== text) window.__positions.push(text)
    }).observe(el, { childList: true, characterData: true, subtree: true })
  })
  await page.getByRole('button', { name: 'Oynat', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Duraklat' })).toBeVisible()

  await expect(page.getByText('Ayet 4 · 5/5')).toBeVisible()
  // Sure bitince durur.
  await expect(page.getByRole('button', { name: 'Oynat', exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.__positions)).toEqual([
    'Ayet 0 · 1/5', 'Ayet 1 · 2/5', 'Ayet 2 · 3/5', 'Ayet 3 · 4/5', 'Ayet 4 · 5/5',
  ])

  // Besmele Fatiha 1:1 kaydından gelir, sonra 112:1..4.
  const base = 'https://verses.quran.com/Alafasy/mp3/'
  expect([...new Set(audioRequests)]).toEqual(
    ['001001', '112001', '112002', '112003', '112004'].map((n) => `${base}${n}.mp3`),
  )
})

test('ayete dokununca o ayetten çalar', async ({ page, audioRequests }) => {
  await openSurah(page, 'İhlas')
  await page.getByRole('button', { name: '4. ayeti baştan oynat' }).click()
  await expect(page.getByText('Ayet 4 · 5/5')).toBeVisible()
  await expect.poll(() => audioRequests).toContain('https://verses.quran.com/Alafasy/mp3/112004.mp3')
  // Son ayet gerçekten çalıp bitince sure okundu sayılır.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('quran-app:completed-dates')))
    .not.toBeNull()
})

test('favori sayfa yenilenince de durur', async ({ page }) => {
  await page.getByRole('button', { name: 'İhlas işaretlenenlere ekle' }).click()
  await page.reload()
  await page.getByRole('button', { name: '★ İşaretlenenler' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)

  await openSurah(page, 'İhlas')
  await page.getByRole('button', { name: 'İşaretlenenlerden çıkar' }).click()
  await page.getByRole('button', { name: '← Sureler' }).click()
  await page.getByRole('button', { name: '★ İşaretlenenler' }).click()
  await expect(page.getByText('Henüz işaretlenen sure yok')).toBeVisible()
})

test('yer işareti eklenir, ayetine götürür, silinir', async ({ page }) => {
  await openSurah(page, 'İhlas')
  await page.getByRole('button', { name: '3. ayete yer imi koy' }).click()
  await page.reload()

  await page.getByRole('button', { name: 'Yer işaretlerim' }).click()
  await page.getByRole('heading', { name: 'İhlas · 3. ayet' }).click()
  await expect(page.getByRole('button', { name: '3. ayetin yer imini kaldır' })).toBeInViewport()

  await page.getByRole('button', { name: '← Sureler' }).click()
  await page.getByRole('button', { name: 'Yer imini sil' }).click()
  await expect(page.getByText('Henüz yer imi yok')).toBeVisible()
})

test('okundu işareti seriyi artırır', async ({ page }) => {
  const streak = page.getByText('gün üst üste okuma').locator('..')
  await expect(streak).toHaveText('0gün üst üste okuma')

  await openSurah(page, 'İhlas')
  await page.getByRole('button', { name: 'Okudum olarak işaretle' }).click()
  await expect(page.getByRole('button', { name: '✓ Bugün okundu olarak işaretlendi' })).toBeVisible()
  await page.reload()

  await expect(streak).toHaveText('1gün üst üste okuma')
  await expect(card(page, 'İhlas')).toContainText('Bugün okundu')
})

test('ayarlar kalıcıdır ve okuma ekranına yansır', async ({ page }) => {
  await openSettings(page)
  await page.getByRole('button', { name: 'En Büyük' }).click()
  await page.getByRole('button', { name: /Ali Bulaç/ }).click()
  await page.reload()

  const scale = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue('--font-scale'))
  expect(await scale()).toBe('1.5')

  await openSettings(page)
  await expect(page.getByRole('button', { name: 'En Büyük' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '← Geri' }).click()
  await openSurah(page, 'İhlas')
  await expect(page.getByText(surahData(112)[1].translations['tr-6']).first()).toBeVisible()
})

test.describe('çevrimdışı', () => {
  test.use({ serviceWorkers: 'allow' })

  test('açılmış sure internet olmadan da açılır', async ({ page, context }) => {
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload() // Sayfa artık service worker üzerinden yükleniyor.
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    await openSurah(page, 'İhlas')
    await expect(page.locator('p[lang="ar"]')).toHaveCount(5)
    await expect
      .poll(() => page.evaluate(async () => (await (await caches.open('surah-data')).keys()).length))
      .toBeGreaterThan(0)

    await context.setOffline(true)
    await page.reload()
    await openSurah(page, 'İhlas')
    await expect(page.locator('p[lang="ar"]')).toHaveCount(5)
  })
})
