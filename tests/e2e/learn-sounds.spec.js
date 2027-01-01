import { ROW_NUMBERS, rowItems, toWav } from '../../src/lib/learn/teacher.js'
import { RATE, pitch, plan, render, toneOf } from '../data/ton-kaydi.js'
import { expect, openSettings, records, test } from './fixtures'
import { KEY, PACK, content, doStep, evening, lessonOf, manifestFor, recordAfter } from './learn-fixture'

// Kayıtlar tondur; gerçek ses ya da konuşma kullanılmaz. Mikrofon da taklittir.
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
})

const wavOf = (list) => Buffer.from(toWav(render(list), RATE))
const SHAPE = { gap: 900, vary: 0.05 }
const GOOD = wavOf(plan(SHAPE))
const fileOf = (buffer, name = 'kayit.wav') => ({ name, mimeType: 'audio/wav', buffer })
/** Öge kimliği → hoca kaydındaki tonu. */
const TONES = new Map(ROW_NUMBERS.flatMap((n) => rowItems(n).map((id, i) => [id, toneOf(n, i + 1)])))

/** Çalınan her parçayı saklar; testler uzamasın diye sesi hızlandırır. */
const spy = (page) =>
  page.addInitScript(() => {
    window.played = []
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.played.push({ rate: this.buffer.sampleRate, samples: [...this.buffer.getChannelData(0)] })
      this.playbackRate.value = 8
      return start.apply(this, args)
    }
  })
/** Şimdiye kadar çalınan tonlar; liste boşaltılır. */
const heard = async (page) =>
  (await page.evaluate(() => window.played.splice(0))).map((p) => pitch(Float32Array.from(p.samples), p.rate))

const begin = async (page, data = {}) => {
  await spy(page)
  await page.clock.setFixedTime(evening(0))
  await page.goto('./')
  await page.evaluate((entries) => {
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v)
  }, { 'quran-app:prefs': '{"learnEnabled":true}', ...data })
  await page.reload()
}
const openSounds = async (page) => {
  await openSettings(page)
  await page.getByRole('button', { name: 'Öğren seslerini aç' }).click()
}
const load = async (page, buffer = GOOD) => {
  await page.getByLabel('Hoca kaydını seç').setInputFiles(fileOf(buffer))
  await expect(page.getByRole('button', { name: /^Satır 28,/ })).toBeVisible()
}
const back = (page, name = '← Geri') => page.getByRole('button', { name }).click()
const goLearn = async (page) => {
  await back(page)
  await back(page)
  await page.getByRole('button', { name: /^Öğren/ }).click()
}
const approve = async (page, row) => {
  await page.getByRole('button', { name: new RegExp(`^Satır ${row},`) }).click()
  await page.getByRole('button', { name: `Evet, ${row}`, exact: true }).click()
  await expect(page.getByRole('heading', { name: `Satır ${row}`, exact: true })).toHaveCount(0)
}
const expectReachable = async (page) => {
  const bad = await page.locator('button:visible').evaluateAll((list) =>
    list.map((el) => [el.textContent, el.getBoundingClientRect()])
      .filter(([, r]) => r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth)
      .map(([t, r]) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`))
  expect(bad).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('onaylanan satırın sesi derste doğru harfle çalar; onaylanmayan hiç çalmaz; hiçbir ses ağa çıkmaz', async ({ page, context }) => {
  test.setTimeout(90_000)
  const requests = []
  context.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() }))
  await begin(page)
  await openSounds(page)
  await expect(page.getByText('yalnızca bu telefonda durur').first()).toBeVisible()
  await load(page)
  await expect(page.getByText('0 satır onaylı, 28 satır kontrol bekliyor, 0 satır eksik.')).toBeVisible()
  await expectReachable(page)

  // Yüklü ama onaysız: derste hiçbir ses çalmaz, adım sessiz olduğunu söyler.
  await goLearn(page)
  await page.getByRole('button', { name: /^Derse başla/ }).click()
  await expect(page.getByText('hoca kaydı yok; bu adım sessiz')).toBeVisible()
  for (let i = 0; i < 5; i++) await doStep(page)
  expect(await heard(page)).toEqual([])
  await back(page, '← Ara ver')
  await back(page)

  // Lâm (23) ve mim (24) onaylanır: numara, dört ses, sonraki numara çalınır.
  await openSounds(page)
  for (const row of [23, 24]) {
    await page.getByRole('button', { name: new RegExp(`^Satır ${row},`) }).click()
    const yes = page.getByRole('button', { name: `Evet, ${row}`, exact: true })
    await expect(page.getByText(`Duyduğun numara ${row} mü?`)).toBeVisible()
    await expect(yes).toBeEnabled()
    expect(await heard(page)).toEqual([0, 1, 2, 3, 4].map((c) => toneOf(row, c)).concat(toneOf(row + 1, 0)))
    await expectReachable(page)
    await yes.click()
    await expect(page.getByRole('heading', { name: `Satır ${row + 1}`, exact: true })).toBeVisible()
    await back(page, '← Satırlar')
    await heard(page)
  }
  await expect(page.getByText('2 satır onaylı, 26 satır kontrol bekliyor')).toBeVisible()

  await goLearn(page)
  await expect(page.getByText('112 harf ve hece sesinden 8 tanesi hazır.')).toBeVisible()
  await page.getByRole('button', { name: /^Derse devam et/ }).click()
  let listened = 0
  while (await lessonOf(page)) {
    const { steps, at } = await lessonOf(page)
    const { i } = steps[at]
    const loud = ['harf-0644', 'harf-0645'].includes(i)
    if (loud) {
      // Yazılış baştan gösterilmez; duyulan sesin yazılışı seçilir.
      await expect(page.getByText(/^Duyduğun harfin/)).toBeVisible()
      await expect(page.locator(`[data-option="${i}"]`)).toBeEnabled()
      await page.getByRole('button', { name: 'Yeniden dinle' }).click()
      await expect(page.getByRole('button', { name: 'Yeniden dinle' })).toBeVisible()
      listened++
    } else await expect(page.getByText('hoca kaydı yok; bu adım sessiz')).toBeVisible()
    await doStep(page)
    const tones = await heard(page)
    expect(new Set(tones)).toEqual(new Set(loud ? [TONES.get(i)] : []))
  }
  expect(listened).toBeGreaterThan(2)

  // Kendi kaydı: önce hoca, sonra kendi sesi. Sonra yine ağ denetimi.
  await page.clock.setFixedTime(evening(1))
  await page.reload()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse başla/ }).click()
  while ((await lessonOf(page)).steps[(await lessonOf(page)).at].i !== 'harf-0644') await doStep(page)
  await page.locator('[data-option="harf-0644"]').click()
  await heard(page)
  await page.getByRole('button', { name: 'Kendini kaydet' }).click()
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  await page.getByRole('button', { name: 'Kaydı bitir' }).waitFor()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Kaydı bitir' }).click()
  await expect(page.getByRole('button', { name: 'Önce hoca, sonra sen' })).toBeVisible()
  const both = await heard(page)
  expect(both).toHaveLength(2)
  expect(both[0]).toBe(TONES.get('harf-0644'))

  expect(requests.length).toBeGreaterThan(5)
  for (const r of requests) {
    expect([r.url, r.method, r.body]).toEqual([expect.stringMatching(/^http:\/\/localhost:4173\/kuran-uygulamasi\/[\w./-]*(\?v=[\w.-]+)?$/), 'GET', null])
  }
})

test('sınırlar ve onaylar yedeğe girer, ses girmez; aynı dosya yeni cihazda onayları geri getirir', async ({ page, browser }) => {
  await begin(page)
  await openSounds(page)
  await load(page)
  await approve(page, 23)
  await back(page, '← Satırlar')
  await back(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Yedekle', exact: true }).click(),
  ])
  const mine = await records(page)
  const text = await (await import('node:fs/promises')).readFile(await download.path(), 'utf8')
  expect(text.length).toBeLessThan(20_000)
  expect(JSON.parse(mine['quran-app:learn-sounds']).rows['23'].by).toBe('ben')

  const other = await browser.newContext({ serviceWorkers: 'block' })
  const fresh = await other.newPage()
  await begin(fresh)
  await openSettings(fresh)
  await fresh.getByLabel('Yedek dosyası seç').setInputFiles(await download.path())
  await fresh.getByRole('button', { name: 'Bu yedeği yükle' }).click()
  await expect(fresh.getByText('Hoca kaydının sesi yedekte bulunmaz')).toBeVisible()
  expect(await records(fresh)).toEqual(mine)
  await back(fresh)
  await fresh.getByRole('button', { name: /^Öğren/ }).click()
  await expect(fresh.getByText('Hoca kaydının onayladığın 1 satırı bu cihazda yok')).toBeVisible()
  await back(fresh)
  await openSounds(fresh)
  await expect(fresh.getByRole('button', { name: 'Satır 23, onaylı ama sesi bu cihazda yok' })).toBeVisible()
  // Başka kayıt eski onayları getirmez.
  await load(fresh, wavOf(plan({ ...SHAPE, seed: 9 })))
  await expect(fresh.getByText('Kayıt bölündü')).toBeVisible()
  await expect(fresh.getByRole('button', { name: 'Satır 23, kontrol bekliyor' })).toBeVisible()
  await expect(fresh.getByText('Onayladığın 1 satırın sesi bu cihazda yok')).toBeVisible()
  await load(fresh)
  await expect(fresh.getByText('sınırlar ve 1 satırın onayı geri geldi')).toBeVisible()
  await expect(fresh.getByRole('button', { name: 'Satır 23, onaylı', exact: true })).toBeVisible()
  await goLearn(fresh)
  await expect(fresh.getByText('112 harf ve hece sesinden 4 tanesi hazır.')).toBeVisible()
  await other.close()
})

test('eksik sesli kayıtta satırlar ayrılmaz; numara gösterilince ve ayrı dosyayla tamamlanır', async ({ page }) => {
  test.setTimeout(60_000)
  const list = plan(SHAPE)
  list.splice(7, 1) // 2. satırın üstünü atlanmış
  await begin(page)
  await openSounds(page)
  await load(page, wavOf(list))
  await expect(page.getByText('Kayıtta 139 ses bulundu; 140 olmalıydı')).toBeVisible()
  await expect(page.getByText('0 satır onaylı, 0 satır kontrol bekliyor, 28 satır eksik.')).toBeVisible()

  await page.getByRole('button', { name: /^Satır 1,/ }).click()
  await expectReachable(page)
  await page.locator('[data-sound="0"]').click()
  await page.getByRole('button', { name: 'Bu, 1 numarası' }).click()
  await page.getByRole('button', { name: 'Dinleyip onayla' }).click()
  await page.getByRole('button', { name: 'Evet, 1', exact: true }).click()
  // 2. satırda dört ses var: 3 numarası ötrenin yerine düşer, uzunluğu onu ele verir.
  await expect(page.getByText('1 satır onaylı, 0 satır kontrol bekliyor, 27 satır eksik.')).toBeVisible()
  await page.getByRole('button', { name: 'Satır 2, eksik' }).click()
  await expect(page.getByText('bir ses atlanmış ya da iki ses bitişik')).toBeVisible()
  await expect(page.getByRole('button', { name: /onayla|onaya geç/ })).toHaveCount(0)
  await page.locator('[data-sound="9"]').click()
  await page.getByRole('button', { name: 'Bu, 3 numarası' }).click()
  await expect(page.getByText('Bu satırda beş ses bulunamadı')).toBeVisible()

  await page.getByLabel('2. satırın dosyasını seç').setInputFiles(fileOf(wavOf(plan(SHAPE).slice(5, 10)), 'iki.wav'))
  await expect(page.getByText('Duyduğun numara 2 mi?')).toBeVisible()
  await heard(page)
  await page.getByRole('button', { name: 'Evet, 2', exact: true }).click()
  await expect(page.getByText('Duyduğun numara 3 mü?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Evet, 3', exact: true })).toBeEnabled()
  expect((await heard(page)).slice(-6)).toEqual([0, 1, 2, 3, 4].map((c) => toneOf(3, c)).concat(toneOf(4, 0)))
  await back(page, '← Satırlar')
  await expect(page.getByText('2 satır onaylı, 26 satır kontrol bekliyor, 0 satır eksik.')).toBeVisible()
})

test('hoca yanlış bulduğu satırı kapatır; kullanıcı onu yeniden açamaz; silme her şeyi siler', async ({ page }) => {
  await begin(page)
  await openSounds(page)
  await load(page)
  await approve(page, 1)
  await back(page, '← Satırlar')
  await page.getByRole('button', { name: 'Hocam' }).click()
  await page.getByRole('button', { name: 'Dinleyip onayla (satır 1)' }).click()
  await expect(page.getByText('Dört ses, yukarıda yazılanlarla aynı ve doğru mu?')).toBeVisible()
  await page.getByRole('button', { name: 'Hayır, kullanılmasın' }).click()
  await page.getByRole('button', { name: 'Evet, doğru' }).click()
  await expect(page.getByRole('heading', { name: 'Satır 3', exact: true })).toBeVisible()
  await back(page, '← Satırlar')
  await expect(page.getByRole('button', { name: 'Satır 2, onaylı' })).toBeVisible()
  await page.getByRole('button', { name: 'Ben', exact: true }).click()
  await page.getByRole('button', { name: 'Satır 1, eksik' }).click()
  await expect(page.getByText('Hoca bu satırın sesini doğru bulmadı')).toBeVisible()
  await expect(page.getByRole('button', { name: /onayla|onaya geç/ })).toHaveCount(0)
  await back(page, '← Satırlar')

  await page.getByRole('button', { name: 'Hoca kaydını sil' }).click()
  await page.getByRole('button', { name: 'Sil', exact: true }).click()
  await expect(page.getByText('Kayıtlar silindi.')).toBeVisible()
  expect(JSON.parse((await records(page))['quran-app:learn-sounds'])).toMatchObject({ main: null, rows: {}, files: {} })
  const left = await page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open('quran-app-sounds', 1)
    open.onsuccess = () => {
      const tx = open.result.transaction(['files', 'clips'])
      const counts = ['files', 'clips'].map((s) => tx.objectStore(s).count())
      tx.oncomplete = () => done(counts.map((c) => c.result))
    }
  }))
  expect(left).toEqual([0, 0])
})

test('dosya ya da karar değişince eski onay yanlış sesi açık tutmaz', async ({ page }) => {
  test.setTimeout(60_000)
  const row = (n, state) => page.getByRole('button', { name: `Satır ${n}, ${state}`, exact: true })
  const rows = async () => JSON.parse((await records(page))['quran-app:learn-sounds']).rows
  await begin(page)
  await openSounds(page)
  await load(page)
  await approve(page, 3)
  await back(page, '← Satırlar')

  // Asıl kayıt yanlışlıkla tek satırın dosyası olarak da seçilirse öbür satırlar bozulmaz.
  await row(5, 'kontrol bekliyor').click()
  await page.getByRole('button', { name: 'Hayır, düzelt' }).click()
  await page.getByLabel('5. satırın dosyasını seç').setInputFiles(fileOf(GOOD))
  await expect(page.getByText('Dosyada 140 ses bulundu; tam beş olmalı')).toBeVisible()
  await back(page, '← Satırlar')
  await expect(row(5, 'eksik')).toBeVisible()
  await expect(row(3, 'onaylı')).toBeVisible()
  await expect(row(6, 'kontrol bekliyor')).toBeVisible()

  // Hoca hem asıl kaydı hem ayrı dosyayı yanlış bulur: dosyadan vazgeçmek satırı yeniden açmaz.
  await page.getByRole('button', { name: 'Hocam' }).click()
  const refuse = async () => {
    await page.getByRole('button', { name: 'Hayır, kullanılmasın' }).click()
    await back(page, '← Satırlar')
  }
  await row(7, 'kontrol bekliyor').click()
  await refuse()
  await row(7, 'eksik').click()
  await expect(page.getByText('Dört ses, yukarıda yazılanlarla')).toBeVisible()
  await back(page, '← Satırlar')
  await page.getByRole('button', { name: 'Ben', exact: true }).click()
  await row(7, 'eksik').click()
  await page.getByLabel('7. satırın dosyasını seç').setInputFiles(fileOf(wavOf(plan(SHAPE).slice(30, 35)), 'yedi.wav'))
  await back(page, '← Satırlar')
  await page.getByRole('button', { name: 'Hocam' }).click()
  await row(7, 'kontrol bekliyor').click()
  await refuse()
  await page.getByRole('button', { name: 'Ben', exact: true }).click()
  await row(7, 'eksik').click()
  await page.getByRole('button', { name: 'Ayrı dosyadan vazgeç' }).click()
  await expect(page.getByText('Hoca bu satırın sesini doğru bulmadı')).toBeVisible()
  await back(page, '← Satırlar')

  // Onaylı satıra "hayır" denince onay hemen kalkar.
  await row(3, 'onaylı').click()
  await expect(page.getByText('Sen onayladın.')).toBeVisible()
  await page.getByRole('button', { name: 'Hayır, düzelt' }).click()
  await expect(page.getByRole('heading', { name: 'Satır 3: elle düzelt' })).toBeVisible()
  expect(await rows()).toEqual({})
  await page.getByRole('button', { name: 'Dinleyip onayla' }).click()
  await page.getByRole('button', { name: 'Evet, 3', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Satır 4', exact: true })).toBeVisible()
  await back(page, '← Satırlar')

  // Yeni kayıt yüklenince satır yeniden onay bekler.
  await load(page, wavOf(plan({ ...SHAPE, seed: 9 })))
  await expect(row(3, 'kontrol bekliyor')).toBeVisible()
  await row(3, 'kontrol bekliyor').click()
  await expect(page.getByText('derste önceki kayıttan onaylanan ses çalar')).toBeVisible()
  await back(page, '← Satırlar')

  // Bilgi bozulsa da cihazdaki ses silinebilir.
  await page.evaluate(() => localStorage.setItem('quran-app:learn-sounds', '{"v":1,'))
  await back(page)
  await page.getByRole('button', { name: 'Öğren seslerini aç' }).click()
  await expect(page.getByRole('alert')).toContainText('bilgisi okunamadı')
  await page.getByRole('button', { name: 'Hoca kaydını sil' }).click()
  await page.getByRole('button', { name: 'Sil', exact: true }).click()
  await expect(page.getByText('Kayıtlar silindi.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hoca kaydını sil' })).toHaveCount(0)
  expect(Object.keys(await records(page)).filter((k) => k.includes('bozuk'))).toHaveLength(1)
})

test('bitişik iki ses olabilecek satırı yalnızca hoca onaylar', async ({ page }) => {
  const list = plan(SHAPE)
  // 7. satırın numarası adla bitişik; sondaki fazla ses sayıyı yine 140 yapar.
  list[30].gap = 100
  list.splice(35, 0, { ...list[34] })
  await begin(page)
  await openSounds(page)
  await load(page, wavOf(list))
  await page.getByRole('button', { name: 'Satır 7, eksik' }).click()
  await expect(page.getByText('Bunu yalnızca hoca ayırt edebilir')).toBeVisible()
  await expect(page.getByRole('button', { name: /onayla|onaya geç/ })).toHaveCount(0)
  await back(page, '← Satırlar')
  await page.getByRole('button', { name: 'Hocam' }).click()
  await page.getByRole('button', { name: 'Satır 7, eksik' }).click()
  await page.getByRole('button', { name: 'Evet, doğru' }).click()
  await back(page, '← Satırlar')
  await expect(page.getByRole('button', { name: 'Satır 7, onaylı' })).toBeVisible()
})

test('ses olmayan ve gürültülü dosya reddedilir; yüklü kayıt değişmez', async ({ page }) => {
  await begin(page)
  await openSounds(page)
  await load(page)
  const before = (await records(page))['quran-app:learn-sounds']
  for (const [buffer, message] of [
    [Buffer.from('ses değil'), 'ses olarak açılamadı'],
    [Buffer.from(toWav(render([], { lead: 5000, noise: 0.2 }), RATE)), 'ayırt edilemedi'],
  ]) {
    await page.getByLabel('Hoca kaydını seç').setInputFiles(fileOf(buffer))
    await expect(page.getByRole('alert')).toContainText(message)
    expect((await records(page))['quran-app:learn-sounds']).toBe(before)
  }
})

test('mikrofon izni yokken ve paylaşma desteklenmezken ders sürer', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      if (!window.allowMic) throw new DOMException('yok', 'NotAllowedError')
      return window.realMic({ audio: true })
    }
    window.realMic = MediaDevices.prototype.getUserMedia.bind(navigator.mediaDevices)
    navigator.canShare = undefined
  })
  await begin(page)
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse başla/ }).click()
  await page.getByRole('button', { name: 'Kendini kaydet' }).click()
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  await expect(page.getByRole('alert')).toContainText('Mikrofon izni verilmedi')

  await page.evaluate(() => { window.allowMic = true })
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Kaydı bitir' }).click()
  await expect(page.getByRole('button', { name: 'Kaydını dinle' })).toBeVisible()
  await expect(page.getByText('Karşılaştıracak hoca sesi yok')).toBeVisible()
  await expectReachable(page)
  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await expect(page.getByRole('alert')).toContainText('paylaşmayı desteklemiyor')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Kaydı indir' }).click()])
  expect(download.suggestedFilename()).toBe('okuma-harf-0627.wav')
  await page.getByRole('button', { name: 'Kaydı sil' }).click()
  await expect(page.getByText('Kaydın silindi.')).toBeVisible()
  await page.getByRole('button', { name: 'Derse dön' }).click()
  while (await lessonOf(page)) await doStep(page)
  await expect(page.getByRole('heading', { name: 'Bugünlük bitti' })).toBeVisible()
})

test('kelimede önce kâri sonra kendi sesi; hocanın "tekrar çalış" dediği öge yeniden sorulur', async ({ page, context, audioRequests }) => {
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(PACK) }))
  await page.addInitScript(() => {
    navigator.canShare = ({ files }) => files[0].type === 'audio/wav'
    navigator.share = async ({ files }) => { window.shared = { name: files[0].name, size: files[0].size } }
  })
  await begin(page, { [KEY]: recordAfter(6, PACK, true) })
  await page.clock.setFixedTime(evening(6))
  await openSettings(page)
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(PACK) })
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
  await back(page)
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse devam et/ }).click()
  const { steps, at } = await lessonOf(page)
  await page.getByRole('button', { name: 'Kendini kaydet' }).click()
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Kaydı bitir' }).click()
  await expect.poll(() => audioRequests.length).toBeGreaterThan(0)
  await expect.poll(async () => (await page.evaluate(() => window.played.length))).toBe(1)
  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await expect(page.getByText('Kayıt paylaşıldı.')).toBeVisible()
  expect(await page.evaluate(() => window.shared)).toEqual({ name: `okuma-${steps[at].i}.wav`, size: expect.any(Number) })
  await page.getByRole('button', { name: 'Derse dön' }).click()
  while (await lessonOf(page)) await doStep(page)

  const id = steps[at].i
  const due = async () => JSON.parse((await records(page))[KEY]).items[id].card.due
  const before = await due()
  await expect(page.getByRole('heading', { name: 'Hocaya gönderdiklerin' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Kısa ders/ })).toHaveCount(0)
  await page.getByRole('button', { name: '“Tekrar çalış” dedi' }).click()
  await expect(page.getByText('Sıradaki derste yeniden sorulacak.')).toBeVisible()
  expect(await due()).toBeLessThan(before)
  await page.getByRole('button', { name: /^Derse başla/ }).click()
  expect((await lessonOf(page)).steps.map((s) => s.i)).toContain(id)
  expect(content.items.find((it) => it.id === id).type).toBe('kelime')
})
