import { expect, openSettings, records, test } from './fixtures'
import { introExamples, refOf, spanOf } from '../../src/lib/learn/rules.js'
import { analyze } from '../../src/lib/learn/syllables.js'
import { KEY, PACK, content, doStep, evening, lessonOf, manifestFor, questionOf, recordAtRule, wordIn } from './learn-fixture'

// Mikrofon taklittir.
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
})

const rules = content.items.filter((it) => it.type === 'kural')
const byId = new Map(content.items.map((it) => [it.id, it]))

async function openRule(page, context, id) {
  const { day, record } = recordAtRule(id)
  await context.route('**/assets/packages-*.json', (route) => route.fulfill({ json: manifestFor(PACK) }))
  await page.clock.setFixedTime(evening(day))
  await page.goto('./')
  await page.evaluate(([key, value]) => {
    localStorage.setItem('quran-app:prefs', '{"learnEnabled":true}')
    localStorage.setItem(key, value)
  }, [KEY, record])
  await page.reload()
  await openSettings(page)
  await page.getByLabel('Metin paketi seç').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(PACK) })
  await expect(page.getByText('Metin paketi yüklendi.')).toBeVisible()
  await page.getByRole('button', { name: '← Geri' }).click()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await page.getByRole('button', { name: /^Derse devam et/ }).click()
}
const current = async (page) => {
  const { steps, at } = await lessonOf(page)
  return steps[at]
}

test('cezim dersi: kural kaynağıyla ve vurgulu örneklerle tanıtılır; heceler ve ses ancak okuduktan sonra açılır', async ({ page, context, audioRequests }) => {
  await openRule(page, context, 'kural-cezm')
  const rule = byId.get('kural-cezm')
  await expect(page.getByRole('heading', { name: 'Cezim' })).toBeVisible()
  await expect(page.getByText(rule.body)).toBeVisible()
  await expect(page.getByText(/^Kaynak: .*s\. 46.*s\. 13$/)).toBeVisible()
  await expect(page.getByText('hoca kontrolü bekliyor')).toHaveCount(0)
  const shown = introExamples(rule).map((ref) => wordIn(PACK, ref))
  await expect(page.locator('[data-parts] [lang="ar"]')).toHaveText(shown)
  await expect(page.getByRole('button', { name: 'Dinle' })).toHaveCount(3)
  expect(audioRequests).toEqual([])
  await page.getByRole('button', { name: 'Devam', exact: true }).click()

  const step = await current(page)
  const text = wordIn(PACK, refOf(rule, step))
  expect(introExamples(rule)).not.toContain(refOf(rule, step))
  await expect(page.locator('[lang="ar"]').first()).toHaveText(text)
  for (const hidden of ['Kâriden dinle', 'Okudum', 'Okuyamadım']) await expect(page.getByRole('button', { name: hidden })).toHaveCount(0)
  await expect(page.locator('[data-parts]')).toHaveCount(0)
  await expect(page.getByText(rule.body)).toHaveCount(0)
  expect(audioRequests).toEqual([])

  // Çift dokunuş, aynı yere gelen değerlendirme düğmesine basmaz.
  await page.getByRole('button', { name: 'Kontrol et' }).dblclick()
  expect((await current(page)).p).toBe(0)
  await page.getByRole('button', { name: 'Hata bildir' }).click()
  await page.getByRole('button', { name: 'Kaydet', exact: true }).click()
  expect(JSON.parse((await records(page))['quran-app:learn-reports'])[0].item).toBe(`kural-cezm ${refOf(rule, step)}`)
  const { syllables } = analyze(text)
  await expect(page.locator('[data-parts]')).toHaveAttribute('data-parts', syllables.map((s) => `${s.start}-${s.end}`).join())
  // Kelime tek parça metin olarak kalır.
  expect(await page.locator('[data-parts] [lang="ar"]').evaluate((el) => [el.childNodes.length, el.textContent])).toEqual([1, text])
  expect(audioRequests).toEqual([])
  await page.getByRole('button', { name: 'Kâriden dinle' }).click()
  await expect.poll(() => audioRequests.length).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Okudum' }).click()
  const record = JSON.parse((await records(page))[KEY]).items['kural-cezm']
  expect([record.x, record.w]).toEqual([1, [1]])
})

test('uzatan elif: yanıt işaretlerden denetlenir, yanlışta doğrusu ve kural gösterilir', async ({ page, context }) => {
  await openRule(page, context, 'kural-med-elif')
  await doStep(page)
  const step = await current(page)
  await expect(page.getByRole('button', { name: 'Kontrol et' })).toHaveCount(0)
  const rule = byId.get('kural-med-elif')
  const text = wordIn(PACK, refOf(rule, step))
  // Uydurma kelimede uzayan harf ilkidir, ikincisi uzamaz.
  await page.locator('[data-option]').nth(1).click()
  await expect(page.getByText('✗ Yanlış. Doğrusu ✓ işaretli.')).toBeVisible()
  await expect(page.locator('[data-option="harf-0"]')).toContainText('✓')
  await expect(page.getByText(rule.body)).toBeVisible()
  await expect(page.locator('[data-parts] [lang="ar"]')).toHaveText(text)
  expect(JSON.parse((await records(page))[KEY]).items['kural-med-elif'].w).toEqual([0])
  await page.getByRole('button', { name: 'Devam', exact: true }).click()
  await page.locator('[data-option="harf-0"]').click()
  await expect(page.getByText('✓ Doğru')).toBeVisible()
  expect(JSON.parse((await records(page))[KEY]).items['kural-med-elif'].w).toEqual([0, 1])
})

test('hocaya sorulacak derste not görünür; kural kelimesi kaydedilir ve hocaya gönderilir', async ({ page, context }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true
    navigator.share = async ({ files }) => { window.shared = files[0].name }
  })
  await openRule(page, context, 'kural-med-isareti')
  await expect(page.getByText('hoca kontrolü bekliyor')).toBeVisible()
  await doStep(page)
  const rule = byId.get('kural-med-isareti')
  const ref = refOf(rule, await current(page))
  await page.getByRole('button', { name: 'Kendini kaydet' }).click()
  await page.getByRole('button', { name: 'Kaydı başlat' }).click()
  // Ekranın yeniden çizilmesi süren kaydı kesmez.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Kaydı bitir' }).click()
  await page.getByRole('button', { name: 'Hocaya gönder' }).click()
  await expect(page.getByText('Kayıt paylaşıldı.')).toBeVisible()
  const id = `kelime-${ref.replaceAll(':', '-')}`
  expect(await page.evaluate(() => window.shared)).toBe(`okuma-${id}.wav`)
  await page.getByRole('button', { name: 'Derse dön' }).click()
  await page.getByRole('button', { name: 'Kontrol et' }).click()
  await page.getByRole('button', { name: 'Okudum' }).click()
  await page.getByRole('button', { name: '← Ara ver' }).click()
  await expect(page.getByRole('heading', { name: 'Hocaya gönderdiklerin' })).toBeVisible()
  await page.getByRole('button', { name: '“Tekrar çalış” dedi' }).click()
  await expect(page.getByText('Sıradaki derste yeniden sorulacak.')).toBeVisible()
  const state = JSON.parse((await records(page))[KEY])
  expect(state.items['kural-med-isareti'].card.due).toBe(state.lesson.day)
})

test('tenvinden geçiş: kelime yanındakiyle gösterilir, heceler iki kelimeye yayılır', async ({ page, context }) => {
  await openRule(page, context, 'kural-tenvin-gecis')
  const rule = byId.get('kural-tenvin-gecis')
  const pack = JSON.parse(PACK)
  await expect(page.locator('[data-parts] [lang="ar"]')).toHaveText(introExamples(rule).map((ref) => spanOf(rule, ref, pack).text))
  await page.getByRole('button', { name: 'Devam', exact: true }).click()
  const span = spanOf(rule, refOf(rule, await current(page)), pack)
  expect(span.to).toBe(span.from + 1)
  await expect(page.locator('[lang="ar"]').first()).toHaveText(span.text)
  await expect(page.getByText('Soluk yazılan, yanındaki kelimedir; birlikte oku.')).toBeVisible()
  await page.getByRole('button', { name: 'Kontrol et' }).click()
  const { syllables } = analyze(span.text)
  expect(syllables.some((s) => s.nun)).toBe(true)
  await expect(page.locator('[data-parts]')).toHaveAttribute('data-parts', syllables.map((s) => `${s.start}-${s.end}`).join())
  // Hece çizgileri yazının dışına taşmaz.
  const box = await page.locator('[data-parts]').boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width)
})

test('takının lâmı ve durak işareti: yanıt denetlenir, önceki dersin kelimeleri araya karışır', async ({ page, context }) => {
  await openRule(page, context, 'kural-el-semsi')
  await expect(page.getByText('hoca kontrolü bekliyor')).toBeVisible()
  await doStep(page)
  const answers = []
  while (answers.length < 5) {
    const step = await current(page)
    if (step.i !== 'kural-el-semsi') { await doStep(page); continue }
    const { options, answer } = questionOf(byId.get(step.i), step)
    await expect(page.locator('[data-option]')).toHaveText(options.map((o) => o.label))
    // Başlık yanıtı söylemez; yanıttan sonra kelimenin kendi kuralı açılır.
    await expect(page.getByText('Elif lâm takısı', { exact: true })).toBeVisible()
    await expect(page.getByText(/lâm okun(ur|maz)$/)).toHaveCount(0)
    answers.push(answer)
    await page.locator(`[data-option="${answer}"]`).click()
    await expect(page.getByText(byId.get(answer === 'okunur' ? 'kural-el-kameri' : 'kural-el-semsi').body)).toBeVisible()
    await page.getByRole('button', { name: 'Devam', exact: true }).click()
  }
  expect(new Set(answers)).toEqual(new Set(['okunmaz', 'okunur']))
  expect(JSON.parse((await records(page))[KEY]).items['kural-el-semsi'].w).toEqual([1, 1, 1, 1, 1])
})

// Parçalar birlikte yürür; biri yavaşlarsa hangi kuralda olduğu görünür.
for (const part of Array.from({ length: Math.ceil(rules.length / 5) }, (_, i) => i)) {
  const list = rules.slice(part * 5, part * 5 + 5)
  test(`${part * 5 + 1}-${part * 5 + list.length}. kurallar ekranda açılır, soruları yanıtlanır`, async ({ page, context }) => {
    await openRule(page, context, list[0].id)
    for (const rule of list) {
      const { day, record } = recordAtRule(rule.id)
      await page.clock.setFixedTime(evening(day))
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, record])
      await page.reload()
      await page.getByRole('button', { name: /^Öğren/ }).click()
      await expect(page.getByText('gizlendi')).toHaveCount(0)
      await page.getByRole('button', { name: /^Derse devam et/ }).click()
      await expect(page.getByRole('heading', { name: rule.title })).toBeVisible()
      let asked = 0
      while (asked < 2) {
        const step = await doStep(page)
        if (step.k === 'soru' && step.i === rule.id) asked++
      }
      expect(JSON.parse((await records(page))[KEY]).items[rule.id].x).toBe(2)
    }
  })
}

test('paket yokken 2. ve 3. basamak ile sure okuma kapalıdır, nedeni yazar; ders yine tamamlanır', async ({ page }) => {
  const { day, record } = recordAtRule('kural-zamir')
  await page.clock.setFixedTime(evening(day + 30)) // Harf tekrarlarının zamanı gelmiş olsun.
  await page.goto('./')
  await page.evaluate(([key, value]) => {
    localStorage.setItem('quran-app:prefs', '{"learnEnabled":true}')
    localStorage.setItem(key, value)
  }, [KEY, record])
  await page.reload()
  await page.getByRole('button', { name: /^Öğren/ }).click()
  await expect(page.getByText('2. ve 3. basamaktaki okuma kuralları da paketsiz açılmaz')).toBeVisible()
  await expect(page.getByText('Sure okuma kapalı: ayetler yalnızca onaylı metin paketiyle gösterilir.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sure oku' })).toHaveCount(0)
  await page.getByRole('button', { name: /^(Kısa ders|Derse başla)/ }).last().click()
  while (await lessonOf(page)) {
    expect(['harf', 'hece']).toContain(byId.get((await current(page)).i).type)
    await doStep(page)
  }
  await expect(page.getByText(/^Son ders:/)).toBeVisible()
})
