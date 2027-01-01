import { createHash } from 'node:crypto'
import { expect, openSettings, records, silentWav, test } from './fixtures'
import { KEY, PACK, doStep, evening, lessonOf, manifestFor, published, recordAfter } from './learn-fixture'

const approve = (context) =>
  context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(PACK) }))

const seed = (page, data) =>
  page.evaluate((entries) => {
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v)
  }, data)
const ENABLED = { 'quran-app:prefs': '{"learnEnabled":true}' }

const install = async (page) => {
  await openSettings(page)
  await page
    .getByLabel('Metin paketi seç')
    .setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(PACK) })
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
  await page.getByRole('button', { name: '← Geri' }).click()
}
const openLearn = (page) => page.getByRole('button', { name: /^Öğren/ }).click()
const start = (page) => page.getByRole('button', { name: /^Derse (başla|devam et)/ }).click()

/** Düğmeler en az 44 px mi? Ders adımında ayrıca hepsi ekranın içinde mi? */
async function expectReachable(page, scrolls = false) {
  const bad = await page.locator('button:visible').evaluateAll((list, scrolls) =>
    list
      .map((el) => [el.textContent, el.getBoundingClientRect()])
      .filter(([, r]) => r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth || (!scrolls && r.bottom > innerHeight))
      .map(([t, r]) => `${t} ${Math.round(r.width)}x${Math.round(r.height)} alt ${Math.round(r.bottom)}`),
    scrolls,
  )
  expect(bad).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('Öğren varsayılan kapalıdır; Ayarlar\'dan açılınca ana ekrana gelir', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Fatiha', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Öğren/ })).toHaveCount(0)
  await openSettings(page)
  await page.getByLabel('Öğren (deneme)').check()
  await page.getByRole('button', { name: '← Geri' }).click()
  await openLearn(page)
  await expect(page.getByText('metin paketi yüklü değil')).toBeVisible()
  // Yalnızca bakmak kayıt oluşturmaz.
  expect(Object.keys(await records(page))).toEqual(['quran-app:prefs'])
})

test('ilk ders baştan sona biter, ertesi gün tekrarı gelir', async ({ page }) => {
  await page.clock.setFixedTime(evening(0))
  await page.goto('./')
  await seed(page, ENABLED)
  await page.reload()
  await openLearn(page)
  await expectReachable(page, true)
  await start(page)
  // Geç saatte biten dersten sonra da yarının dersi doğru söylenmeli.
  await page.clock.setFixedTime(new Date(evening(0).getTime() + 2 * 3_600_000))
  let wrong = true
  let steps = 0
  while (await lessonOf(page)) {
    await expectReachable(page)
    const { steps: list, at } = await lessonOf(page)
    const question = list[at].k === 'soru'
    // İlk soru bilerek yanlış: doğrusu gösterilir, ders sonunda yeniden sorulur.
    await doStep(page, !(question && wrong))
    if (question) wrong = false
    steps++
  }
  expect(steps).toBe(17)
  await expect(page.getByRole('heading', { name: 'Bugünlük bitti' })).toBeVisible()
  await expect(page.getByText('Son ders: 13 sorunun 12 tanesi doğru, 4 yeni öge.')).toBeVisible()
  await expect(page.getByText('Yarın yeni dersin hazır olacak.')).toBeVisible()

  await page.clock.setFixedTime(evening(1))
  await page.reload()
  await openLearn(page)
  await expect(page.getByRole('heading', { name: 'Bugünkü ders' })).toBeVisible()
  await start(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Isınma' })).toBeVisible()
  const lesson = await lessonOf(page)
  expect(new Set(lesson.steps.map((s) => s.i)).size).toBe(4)
})

test('kısa dersten sonra günün yeni konulu dersi "kalan tekrar" gibi görünmez', async ({ page }) => {
  await page.clock.setFixedTime(evening(3))
  await page.goto('./')
  await seed(page, { ...ENABLED, [KEY]: recordAfter(3, null) })
  await page.reload()
  await openLearn(page)
  await page.getByRole('button', { name: /^Kısa ders/ }).click()
  while (await lessonOf(page)) await doStep(page)
  await expect(page.getByRole('heading', { name: 'Bugünkü ders' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Derse başla/ })).toBeVisible()
})

test('yarıda kapatılan ders aynı adımdan, aynı seçeneklerle sürer', async ({ page }) => {
  await page.clock.setFixedTime(evening(0))
  await page.goto('./')
  await seed(page, ENABLED)
  await page.reload()
  await openLearn(page)
  await start(page)
  for (let i = 0; i < 6; i++) await doStep(page)
  await expect(page.getByText('7 / 16')).toBeVisible()
  const options = () => page.locator('[data-option]').evaluateAll((l) => l.map((el) => el.dataset.option))
  const before = await options()
  const saved = (await records(page))[KEY]

  await page.reload()
  await openLearn(page)
  await page.getByRole('button', { name: 'Derse devam et (7 / 16)' }).click()
  await expect(page.getByText('7 / 16')).toBeVisible()
  expect(await options()).toEqual(before)
  expect((await records(page))[KEY]).toBe(saved)

  // Yanıt, "Devam"a basılmadan kapatılsa da kayıtlıdır.
  const { steps, at } = await lessonOf(page)
  await page.locator(`[data-option="${steps[at].i}"]`).click()
  await expect(page.getByText('✓ Doğru')).toBeVisible()
  await page.reload()
  await openLearn(page)
  await expect(page.getByRole('button', { name: 'Derse devam et (8 / 16)' })).toBeVisible()
})

test('kelimeli ders paketten okunur, kâri kaydıyla dinlenir ve biter', async ({ page, context, audioRequests }) => {
  await approve(context)
  await page.clock.setFixedTime(evening(6))
  await page.goto('./')
  await seed(page, { ...ENABLED, [KEY]: recordAfter(6, PACK, true) })
  await page.reload()
  await openLearn(page)
  await expect(page.getByText('Kelime alıştırması kapalı')).toBeVisible()
  await page.getByRole('button', { name: '← Geri' }).click()
  await install(page)
  await openLearn(page)
  await expect(page.getByRole('button', { name: /Dersin seslerini indir/ })).toBeVisible()
  await expectReachable(page, true)
  await start(page)
  const seen = new Set()
  while (await lessonOf(page)) {
    await expectReachable(page)
    const { steps, at } = await lessonOf(page)
    const step = steps[at]
    seen.add(step.b)
    if (step.b === 'okuma') {
      const [, s, v, w] = step.i.split('-').map(Number)
      const text = JSON.parse(PACK).verses[`${s}:${v}`][w - 1].trim()
      await expect(page.locator('[lang="ar"]')).toHaveText(text)
      await expect(page.getByRole('button', { name: 'Kâriden dinle' })).toHaveCount(0)
    }
    if (step.k === 'dinle') {
      const [s, v] = step.v.split(':')
      await page.getByRole('button', { name: 'Ayeti dinle' }).click()
      await expect.poll(() => audioRequests.at(-1)).toContain(`${s.padStart(3, '0')}${v.padStart(3, '0')}.mp3`)
    }
    await doStep(page)
  }
  expect([...seen]).toEqual(['okuma', 'dinleme'])
  await expect(page.getByText(/^Son ders: 20 sorunun 20 tanesi doğru/)).toBeVisible()
})

test('uygulama ertesi gün arkadan dönünce yeni günün dersi görünür', async ({ page }) => {
  const comeBack = async (time) => {
    await page.clock.setFixedTime(time)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  }
  await page.clock.setFixedTime(evening(0))
  await page.goto('./')
  await seed(page, ENABLED)
  await page.reload()
  await openLearn(page)
  await start(page)
  for (let i = 0; i < 6; i++) await doStep(page)
  await page.getByRole('button', { name: 'Hata bildir' }).click()
  // Aynı akşam dönünce ders açık kalır.
  await comeBack(new Date(evening(0).getTime() + 3_600_000))
  await expect(page.getByText('7 / 16')).toBeVisible()
  // Ertesi güne kalan ders kapanır; yanıtlar durur.
  await comeBack(evening(1))
  await expect(page.getByRole('heading', { name: 'Bugünkü ders' })).toBeVisible()
  await start(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Olay hiç gelmese de eski derse yanıt yazılmaz.
  const before = (await records(page))[KEY]
  await page.clock.setFixedTime(evening(3))
  const { steps, at } = await lessonOf(page)
  await page.locator(`[data-option="${steps[at].i}"]`).click()
  await expect(page.getByRole('heading', { name: 'Bugünkü ders' })).toBeVisible()
  expect((await records(page))[KEY]).toBe(before)

  await start(page)
  while (await lessonOf(page)) await doStep(page)
  await expect(page.getByRole('heading', { name: 'Bugünlük bitti' })).toBeVisible()
  await comeBack(evening(4))
  await expect(page.getByRole('button', { name: /^Derse başla/ })).toBeVisible()
})

test('hata bildirirken geçen süre yanıta yazılmaz', async ({ page }) => {
  await page.goto('./')
  await seed(page, ENABLED)
  await page.reload()
  await openLearn(page)
  await start(page)
  for (let i = 0; i < 4; i++) await doStep(page)
  const { steps, at } = await lessonOf(page)
  await page.getByRole('button', { name: 'Hata bildir' }).click()
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Vazgeç' }).click()
  await page.locator(`[data-option="${steps[at].i}"]`).click()
  const record = JSON.parse((await records(page))[KEY]).items[steps[at].i]
  expect(record.t.ms).toBeGreaterThan(0)
  expect(record.t.ms).toBeLessThan(3000)
})

test('hata bildirimi ve yarım ders yedekten birebir geri gelir', async ({ page, browser }) => {
  await page.clock.setFixedTime(evening(0))
  await page.goto('./')
  await seed(page, ENABLED)
  await page.reload()
  await openLearn(page)
  await start(page)
  for (let i = 0; i < 5; i++) await doStep(page)
  const { steps, at } = await lessonOf(page)
  await page.getByRole('button', { name: 'Hata bildir' }).click()
  await page.getByRole('textbox').fill('deneme notu')
  await expectReachable(page)
  await page.getByRole('button', { name: 'Kaydet' }).click()
  await expect(page.getByText('Bildirimin kaydedildi')).toBeVisible()
  await page.getByRole('button', { name: '← Ara ver' }).click()
  await page.getByRole('button', { name: '← Geri' }).click()
  await openSettings(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Yedekle', exact: true }).click(),
  ])
  const mine = await records(page)
  expect(JSON.parse(mine['quran-app:learn-reports'])[0]).toMatchObject({ item: steps[at].i, note: 'deneme notu' })

  const other = await browser.newContext({ serviceWorkers: 'block' })
  const fresh = await other.newPage()
  await fresh.clock.setFixedTime(evening(0))
  await fresh.goto('./')
  await openSettings(fresh)
  await fresh.getByLabel('Yedek dosyası seç').setInputFiles(await download.path())
  await expect(fresh.getByRole('row', { name: /Öğren: çalışılan öge 0 1/ })).toBeVisible()
  await fresh.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(fresh.getByText('Kayıtların geri yüklendi.')).toBeVisible()
  expect(await records(fresh)).toEqual(mine)
  await fresh.getByRole('button', { name: '← Geri' }).click()
  await openLearn(fresh)
  await expect(fresh.getByRole('button', { name: 'Derse devam et (6 / 16)' })).toBeVisible()
  await other.close()
})

test('ilk sürümün yedeği kayıpsız açılır; ilerleme yeni içerikte sürer', async ({ page }) => {
  const old = JSON.parse(recordAfter(3, null, false, published))
  const data = { ...ENABLED, [KEY]: JSON.stringify(old), 'quran-app:favorites': '["112"]' }
  const createdAt = '2026-01-08T10:00:00.000Z'
  const checksum = createHash('sha256').update(JSON.stringify([1, createdAt, data])).digest('hex')
  const file = JSON.stringify({ type: 'quran-app-backup', version: 1, createdAt, data, checksum })
  await page.clock.setFixedTime(evening(3))
  await page.goto('./')
  await openSettings(page)
  await page.getByLabel('Yedek dosyası seç').setInputFiles({ name: 'eski.json', mimeType: 'application/json', buffer: Buffer.from(file) })
  await page.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(page.getByText('Kayıtların geri yüklendi.')).toBeVisible()
  expect(await records(page)).toEqual(data)
  await page.reload()
  await openLearn(page)
  await expect(page.getByText(`${Object.keys(old.items).length} öge çalışılıyor`)).toBeVisible()
  expect((await records(page))[KEY]).toBe(data[KEY])
  await start(page)
  while (await lessonOf(page)) await doStep(page)
  const now = JSON.parse((await records(page))[KEY])
  for (const [id, r] of Object.entries(old.items)) expect(now.items[id].card.r).toBeGreaterThanOrEqual(r.card.r)
  for (const day of Object.keys(old.log)) expect(now.log[day]).toBeTruthy()
})

test('bozuk kaydın aslı saklanır ve söylenir; dolu depolamada adım ilerlemez', async ({ page }) => {
  await page.goto('./')
  await seed(page, { ...ENABLED, [KEY]: '{"v":1,"items":' })
  await page.reload()
  await openLearn(page)
  await expect(page.getByRole('alert')).toContainText('ayrıca saklandı')
  const all = await records(page)
  expect(Object.entries(all).filter(([k]) => k.includes('bozuk')).map(([, v]) => v)).toEqual(['{"v":1,"items":'])

  await start(page)
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('dolu', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Devam', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('depolama dolu')
  await expect(page.getByText('1 / 16')).toBeVisible()
})

test('okunamayan ses bilgisi yeniden denenebilir', async ({ page, context }) => {
  await approve(context)
  await page.clock.setFixedTime(evening(6))
  await page.goto('./')
  await seed(page, { ...ENABLED, [KEY]: recordAfter(6, PACK, true) })
  await page.reload()
  await install(page)
  await context.route('**/data/surah-*.json*', (route) => route.abort())
  await openLearn(page)
  await start(page)
  await page.getByRole('button', { name: 'Kontrol et' }).click()
  await expect(page.getByText('Ses bilgisi bu cihazda yok')).toBeVisible()
  await page.getByRole('button', { name: 'Sesi yeniden dene' }).click()
  await expect(page.getByText('Ses bilgisi bu cihazda yok')).toBeVisible()
  await context.unroute('**/data/surah-*.json*')
  await page.getByRole('button', { name: 'Sesi yeniden dene' }).click()
  await expect(page.getByRole('button', { name: 'Kâriden dinle' })).toBeEnabled()
})

test.describe('çevrimdışı', () => {
  test.use({ serviceWorkers: 'allow' })

  test('metin, tekrar ve indirilen sesler internetsiz çalışır; eksik ses söylenir', async ({ page, context }) => {
    await approve(context)
    let online = true
    await context.route('**/*.mp3', async (route) => {
      if (!online) return route.abort('internetdisconnected')
      await new Promise((done) => setTimeout(done, 300))
      return route.fulfill({
        contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: silentWav(15),
      })
    })
    await page.clock.setFixedTime(evening(6))
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await seed(page, { ...ENABLED, [KEY]: recordAfter(6, PACK, true) })
    await page.reload()
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    await install(page)
    await openLearn(page)
    // Ders hemen başlatılsa da indirme arkada tamamlanır.
    await page.getByRole('button', { name: /Dersin seslerini indir/ }).click()
    await start(page)
    await doStep(page)
    // Özete dönünce süren indirme görünür, düğme ikinci kez çıkmaz.
    await page.getByRole('button', { name: '← Ara ver' }).click()
    await expect(page.getByRole('button', { name: 'İptal' })).toBeVisible()
    await expect(page.getByText('Offline kullanıma hazır')).toBeVisible()
    const cached = () =>
      page.evaluate(async () => (await (await caches.open('surah-audio')).keys()).map((r) => r.url))
    await expect.poll(async () => (await cached()).length).toBe(5)

    // Bir kayıt eksik kalsın: ders bunu söylemeli.
    await page.evaluate(async () => {
      const cache = await caches.open('surah-audio')
      const [missing] = (await cache.keys()).filter((r) => r.url.endsWith('020125.mp3'))
      await cache.delete(missing)
    })
    online = false
    await context.setOffline(true)
    await page.reload()
    await openLearn(page)
    await page.getByRole('button', { name: /^Derse devam et/ }).click()
    const heard = []
    let missing = 0
    while (await lessonOf(page)) {
      const { steps, at } = await lessonOf(page)
      const step = steps[at]
      if (step.b === 'okuma') {
        await page.getByRole('button', { name: 'Kontrol et' }).click()
        await page.getByRole('button', { name: 'Kâriden dinle' }).click()
        if (step.i === 'kelime-20-125-3') {
          await expect(page.getByText('Bu ses indirilmemiş ve internet yok')).toBeVisible()
          missing++
        } else {
          await expect(page.getByRole('button', { name: 'Durdur' })).toBeVisible()
          await expect(page.getByRole('button', { name: 'Kâriden dinle' })).toBeVisible()
          await expect(page.getByText(/indirilmemiş|çalınamadı/)).toHaveCount(0)
          heard.push(step.i)
        }
      }
      await doStep(page)
    }
    // İlk kelime çevrimiçiyken yapıldı; kalan dördünün birinin sesi eksik.
    expect(heard).toEqual(['kelime-36-3-2', 'kelime-80-5-2', 'kelime-26-215-3'])
    expect(missing).toBe(1)
    await expect(page.getByText(/^Son ders: 20 sorunun 20 tanesi doğru/)).toBeVisible()
    await context.setOffline(false)
  })
})
