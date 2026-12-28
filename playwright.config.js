import { defineConfig, devices } from '@playwright/test'

// Yayındaki alt dizinle aynı: adres hataları (eksik BASE_PATH) burada yakalanır.
process.env.BASE_PATH ??= '/kuran-uygulamasi/'
const base = process.env.BASE_PATH
const port = 4173
const url = `http://localhost:${port}${base}`

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: url,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    // Service worker, taklit ettiğimiz ağ isteklerini araya girip kendisi
    // yapabilir; yalnızca çevrimdışı testi açıkça izin verir.
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  // Testler her seferinde yeni derlenen sürümde çalışır; `dist` CI'da
  // yayımlanan paketin ta kendisidir.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
