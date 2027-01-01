import { readFileSync } from 'node:fs'
import { expect, openSettings, records, silentWav, test } from './fixtures'
import { KEY, SURAH_PACK, evening, manifestFor, recordAfter } from './learn-fixture'

// Mikrofon taklittir; ses kaydı gerçek değildir.
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
})

const read = (path) => JSON.parse(readFileSync(new URL(`../../src/data/${path}`, import.meta.url), 'utf8'))
const data = read('ilk-sureler.json')
const voices = read('sure-ses.json')
const curriculum = read('mufredat.json')
const ALAFASY = 7

async function openSurahs(page, context, prefs = {}) {
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(SURAH_PACK) }))
  await page.clock.setFixedTime(evening(3))
  await page.goto('./')
  await page.evaluate(([key, value, p]) => {
    localStorage.setItem('quran-app:prefs', JSON.stringify({ learnEnabled: true, ...p }))
    localStorage.setItem(key, value)
  }, [KEY, recordAfter(3), prefs])
  await page.reload()
  await openSettings(page)
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(SURAH_PACK) })
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
  await page.getByRole('button', { name: '← Geri' }).click()
  await openList(page)
}
async function openList(page) {
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: 'Sure oku' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'İlk sureler' })).toBeVisible()
}
const openOne = (page, n) => page.getByRole('listitem').nth(n).getByRole('button').click()
const wordsOf = (page) => page.locator('[data-verse] button')

test('11 surenin her ayetinde tecvid yerleri ekranda işaretlidir; eksik ve fazla işaret yoktur', async ({ page, context, audioRequests }) => {
  await openSurahs(page, context)
  const surahs = [...new Set(Object.keys(data.verses).map((k) => k.split(':')[0]))]
  await expect(page.getByRole('listitem')).toHaveCount(surahs.length)
  let seen = 0
  for (const [n, surah] of surahs.entries()) {
    await openOne(page, n)
    const verses = Object.keys(data.verses).filter((k) => k.startsWith(`${surah}:`))
    for (const [i, key] of verses.entries()) {
      await expect(page.locator(`[data-verse="${key}"]`)).toBeVisible()
      const shown = await wordsOf(page).evaluateAll((list) => list.map((b) => [
        b.dataset.places, b.querySelectorAll('[data-parts] > [aria-hidden]').length, b.querySelector('[data-parts]').dataset.parts.split(',').filter(Boolean).length,
      ]))
      const { places, letters } = data.verses[key]
      expect(shown).toHaveLength(letters.length)
      for (const [w, [ids, lines, parts]] of shown.entries()) {
        const own = places.flatMap(([, from, , to], p) => (from <= w + 1 && w + 1 <= to ? [p] : []))
        expect([key, w + 1, ids]).toEqual([key, w + 1, own.join()])
        expect(lines).toBe(parts)
        expect(lines > 0).toBe(own.length > 0)
      }
      seen += places.length
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (i < verses.length - 1) await page.getByRole('button', { name: 'Sonraki ›' }).click()
    }
    await expect(page.getByRole('button', { name: 'Sonraki ›' })).toBeDisabled()
    await page.getByRole('button', { name: '← Geri' }).click()
  }
  expect(seen).toBe(150)
  expect(audioRequests).toEqual([]) // Ses kendiliğinden başlamaz.
})

test('basamaklar: yavaş dinleme perdeyi değiştirmez, okunan kelime izlenir, öğrenci basamaklar arasında dönebilir', async ({ page, context }) => {
  await page.addInitScript(() => {
    window.sounds = []
    const { play } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.play = function () {
      window.sounds.push([this.src.split('/').pop(), this.playbackRate, this.preservesPitch])
      return play.call(this)
    }
  })
  // Kelime zamanları kadar uzun, sessiz bir kayıt.
  await context.route('**/*.mp3', (route) => route.fulfill({ contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: silentWav(7) }))
  await openSurahs(page, context, { reciterId: ALAFASY })
  await openOne(page, 8) // İhlâs
  const followed = data.verses['112:1'].letters.map((_, i) => i + 1).filter((w) => !(voices.off['112:1']?.[ALAFASY] ?? []).includes(w))
  await page.evaluate(() => {
    window.followed = []
    new MutationObserver(() => {
      const at = document.querySelector('[data-verse] [aria-current]')?.dataset.at
      if (at && window.followed.at(-1) !== at) window.followed.push(at)
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-current'] })
  })
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  await expect.poll(() => page.evaluate(() => window.followed.map(Number)), { timeout: 15000 }).toEqual(followed)
  await page.getByRole('button', { name: '■ Durdur' }).click()
  await expect(page.locator('[aria-current]')).toHaveCount(0)
  await page.getByRole('button', { name: '0,5×' }).click()
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  await page.getByRole('button', { name: '■ Durdur' }).click()
  await page.getByRole('button', { name: '3. Hızında' }).click()
  await expect(page.getByRole('group', { name: 'Hız' })).toHaveCount(0)
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  // Basamak değişince ses durur, yenisi kendiliğinden başlamaz.
  await page.getByRole('button', { name: '1. Dinle' }).click()
  await expect(page.getByRole('button', { name: '▶ Ayeti dinle' })).toBeVisible()
  expect(await page.evaluate(() => window.sounds)).toEqual([['112001.mp3', 0.75, true], ['112001.mp3', 0.5, true], ['112001.mp3', 1, true]])
  // Aynı anda tek ses: kelime çalınca ayet susar; basamak değişince kelime vurgusu kalkar.
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  await wordsOf(page).nth(0).click()
  await page.getByRole('region', { name: 'Seçilen kelime' }).getByRole('button', { name: /dinle/ }).first().click()
  await expect(page.getByRole('button', { name: '■ Durdur' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: '▶ Ayeti dinle' })).toBeVisible()
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  await expect(page.locator('[data-verse] [aria-current]')).toHaveCount(1)
  await page.getByRole('button', { name: '4. Kendin' }).click()
  await expect(page.locator('[data-verse] [aria-current]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '● Kendini kaydet' })).toBeVisible()
})

test('tekrar: ayet seçilen sayıda çalar', async ({ page, context }) => {
  await page.addInitScript(() => {
    window.starts = 0
    const { play } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.play = function () { window.starts++; return play.call(this) }
  })
  await openSurahs(page, context)
  await openOne(page, 8)
  await page.getByRole('button', { name: '3 kez' }).click()
  await page.getByRole('button', { name: '▶ Ayeti dinle' }).click()
  await expect.poll(() => page.evaluate(() => window.starts)).toBe(3)
  await expect(page.getByRole('button', { name: '▶ Ayeti dinle' })).toBeVisible()
  expect(await page.evaluate(() => window.starts)).toBe(3)
})

test('kelimeye dokununca dersleri, işaretli yerin sesi ve durma bilgisi açılır', async ({ page, context, audioRequests }) => {
  await openSurahs(page, context)
  await openOne(page, 2) // Kureyş
  const key = '106:1'
  for (const w of data.verses[key].letters.keys()) {
    await wordsOf(page).nth(w).click()
    const panel = page.getByRole('region', { name: 'Seçilen kelime' })
    await expect(panel).toHaveAttribute('data-word', String(w + 1))
    expect(await panel.locator('[data-lesson]').evaluateAll((l) => l.map((x) => x.dataset.lesson))).toEqual(data.verses[key].lessons[w])
    await expect(panel.getByText(curriculum.lessons.find((l) => l.id === data.verses[key].lessons[w].at(-1)).title)).toBeVisible()
    // Kural adı gösterilmez.
    for (const kind of data.kinds.slice(0, 17)) await expect(panel.getByText(kind)).toHaveCount(0)
  }
  const panel = page.getByRole('region', { name: 'Seçilen kelime' })
  await expect(panel.getByText('Ayetin sonunda dur: son harf cezimli okunur.')).toBeVisible()
  await expect(panel.getByText('İşaretli yerlerde kârinin okuyuşunu dinle, aynısını yap.')).toBeVisible()
  await panel.getByRole('button', { name: /dinle/ }).first().click()
  await expect.poll(() => audioRequests.length).toBeGreaterThan(0)
  await wordsOf(page).nth(0).click()
  await expect(page.getByText('Ayetin içindesin: durmadan sonraki kelimeye geç.')).toBeVisible()
})

/** Kayıt penceresinde bir kayıt yapar. */
async function record(page, name) {
  await page.getByRole('button', { name }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: '■ Kaydı bitir' }).click()
}
const takes = (page) => page.evaluate(() => new Promise((done, fail) => {
  const open = indexedDB.open('quran-app-sounds')
  open.onerror = fail
  open.onsuccess = () => {
    const all = open.result.transaction('takes').objectStore('takes').getAll()
    all.onsuccess = () => { open.result.close(); done(all.result.map((t) => [t.id, t.day, t.wav.byteLength])) }
  }
}))

test('ilk kayıt saklanır, son kayıt değişir; yan yana dinlenir, yeniden açılınca durur, ağa ve yedeğe çıkmaz', async ({ page, context }) => {
  const sent = []
  page.on('request', (r) => { if (r.method() !== 'GET' || r.postData()) sent.push(r.url()) })
  await page.addInitScript(() => {
    window.played = []
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) { window.played.push(this.buffer.length); return start.apply(this, args) }
    navigator.canShare = () => true
    navigator.share = async ({ files }) => { window.shared = files[0].name }
  })
  await openSurahs(page, context)
  await openOne(page, 8)
  await page.getByRole('button', { name: '4. Kendin' }).click()
  await page.getByRole('button', { name: '● Kendini kaydet' }).click()
  await expect(page.getByText('yedeğe girmezler')).toBeVisible()
  await record(page, '● Kaydı başlat')
  await expect(page.getByText('İlk kaydın saklandı.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Son kaydın/ })).toBeDisabled()
  const [first] = await takes(page)
  expect(first[0]).toBe('ayet-112-1-ilk')

  await page.clock.setFixedTime(evening(4))
  await record(page, '● Yeniden kaydet')
  await expect(page.getByText('Son kaydın değişti; ilk kaydın duruyor.')).toBeVisible()
  await page.waitForTimeout(300)
  await record(page, '● Yeniden kaydet')
  await expect(page.getByRole('button', { name: /Son kaydın/ })).toBeEnabled()
  const list = await takes(page)
  expect(list).toHaveLength(2)
  expect(list).toContainEqual(first)
  expect(list.find(([id]) => id === 'ayet-112-1')[1]).toBe(first[1] + 1)

  // Uygulama kapanıp açılır.
  await page.reload()
  await openList(page)
  await openOne(page, 8)
  await page.getByRole('button', { name: '4. Kendin' }).click()
  await page.getByRole('button', { name: '● Kendini kaydet' }).click()
  await expect(page.getByRole('button', { name: /İlk kaydın/ })).toContainText('8 Ocak')
  await expect(page.getByRole('button', { name: /Son kaydın/ })).toContainText('9 Ocak')
  await page.getByRole('button', { name: '▶ Önce ilk, sonra son kaydın' }).click()
  await expect.poll(() => page.evaluate(() => window.played.length)).toBe(2)
  await expect(page.getByRole('button', { name: /^▶ İlk kaydın/ })).toBeEnabled()

  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await expect(page.getByText('Kayıt paylaşıldı.')).toBeVisible()
  expect(await page.evaluate(() => window.shared)).toBe('okuma-ayet-112-1.wav')
  // Silinen son kayıttır; ilk kayıt durur.
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Son kaydı sil' }).click()
  await expect(page.getByText('Son kaydın silindi.')).toBeVisible()
  expect(await takes(page)).toEqual([first])
  await page.getByRole('button', { name: 'Ayete dön' }).click()

  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: '← Geri' }).click()
  await expect(page.getByText('İhlas suresi, 1. ayet')).toBeVisible()
  await page.getByRole('button', { name: '“Tekrar çalış” dedi' }).click()
  await expect(page.getByText('İhlas suresi, 1. ayet: İlk sureler bölümünden yeniden çalış.')).toBeVisible()
  expect(sent).toEqual([])
  expect(Object.keys(await records(page)).filter((k) => /ayet|take|kayit/.test(k))).toEqual([])
})
