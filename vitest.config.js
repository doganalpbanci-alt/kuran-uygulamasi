import { defineConfig } from 'vitest/config'

// Kayıt mantığı yerel güne göre çalışıyor; sonuç, testin koştuğu bilgisayarın
// saat dilimine göre değişmesin.
process.env.TZ = 'Europe/Istanbul'

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    setupFiles: ['tests/unit/setup.js'],
  },
})
