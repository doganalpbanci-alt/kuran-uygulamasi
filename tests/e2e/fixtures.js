import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'

export { expect }

/** Sessiz, kısa bir WAV: gerçek kâri sesi teste girmez, dış adrese gidilmez. */
export function silentWav(seconds) {
  const rate = 8000
  const size = Math.round(rate * seconds)
  const buf = Buffer.alloc(44 + size, 128)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + size, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate, 28)
  buf.writeUInt16LE(1, 32)
  buf.writeUInt16LE(8, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(size, 40)
  return buf
}

const WAV = silentWav(0.6)

/** Uygulamanın yayımladığı bölüm verisi; beklenen metin teste elle yazılmaz. */
export function surahData(id) {
  const url = new URL(`../../public/data/surah-${id}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8')).verses
}

export const test = base.extend({
  /** İstenen ses adresleri, istek sırasıyla. Beklenmeyen dış istek testi düşürür. */
  audioRequests: [
    async ({ context }, use) => {
      const audio = []
      const unexpected = []
      await context.route(
        (url) => url.hostname !== 'localhost',
        (route) => {
          const url = route.request().url()
          if (!url.endsWith('.mp3')) {
            unexpected.push(url)
            return route.abort()
          }
          audio.push(url)
          return route.fulfill({
            contentType: 'audio/wav',
            headers: { 'access-control-allow-origin': '*' },
            body: WAV,
          })
        },
      )
      await use(audio)
      expect(unexpected).toEqual([])
    },
    { auto: true },
  ],

  /** Sayfada yakalanmamış hata olursa test düşer. */
  pageErrors: [
    async ({ page }, use) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await use(errors)
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})

export const card = (page, name) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) })

export async function openSurah(page, name) {
  await card(page, name).getByRole('heading', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
}

export async function openSettings(page) {
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ayarlar' })).toBeVisible()
}

/** `quran-app:` kayıtlarının ham hâli. */
export const records = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.entries({ ...localStorage }).filter(([k]) => k.startsWith('quran-app:')),
    ),
  )
