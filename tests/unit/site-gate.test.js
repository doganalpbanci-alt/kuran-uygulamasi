import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { handle } from '../../worker/index.js'

const PASSWORD = 'deneme-parolasi-uydurma-1'
const NOW = 1_800_000_000
const DAY = 86400
const env = (password = PASSWORD) => ({
  SITE_PASSWORD: password,
  ASSETS: { fetch: async () => new Response('DOSYA', { headers: { 'Cache-Control': 'public, max-age=0' } }) },
})
const get = (path, headers = {}) => new Request(`https://site.test${path}`, { headers })
const login = (parola, e = env()) =>
  handle(new Request('https://site.test/giris', { method: 'POST', body: new URLSearchParams({ parola }) }), e, NOW)
const cookieOf = (res) => res.headers.get('Set-Cookie')?.split(';')[0]

describe('site kapısı', () => {
  it('girişsiz hiçbir uygulama dosyasını vermez', async () => {
    for (const path of ['/', '/index.html', '/data/1.json', '/assets/index.js', '/sw.js', '/olmayan', '//data/1.json', '/favicon.svg/../data/1.json']) {
      const res = await handle(get(path), env(), NOW)
      expect(res.status, path).toBe(401)
      expect(await res.text()).not.toContain('DOSYA')
    }
  })

  it('veri isteğine sayfa değil, düz 401 döner', async () => {
    expect(await (await handle(get('/data/1.json'), env(), NOW)).text()).toBe('Giriş gerekli')
    expect(await (await handle(get('/', { Accept: 'text/html' }), env(), NOW)).text()).toContain('name="parola"')
  })

  it('doğru parola siteyi açar, yanlış parola açmaz', async () => {
    for (const wrong of ['', ' ', 'yanlis', PASSWORD + 'x', PASSWORD.toUpperCase(), 'a'.repeat(5000)]) {
      const res = await login(wrong)
      expect(res.status).toBe(401)
      expect(res.headers.get('Set-Cookie')).toBeNull()
    }
    const ok = await login(` ${PASSWORD} `)
    expect(ok.status).toBe(303)
    expect(ok.headers.get('Set-Cookie')).toMatch(/Secure; HttpOnly; SameSite=Lax/)
    const page = await handle(get('/data/1.json', { Cookie: `x=1; ${cookieOf(ok)}` }), env(), NOW)
    expect(await page.text()).toBe('DOSYA')
    expect(page.headers.get('Cache-Control')).toBe('private, no-cache')
  })

  it('süresi dolan, değiştirilen ya da eski parolayla alınan giriş geçmez', async () => {
    const cookie = cookieOf(await login(PASSWORD))
    const status = async (c, now = NOW, e = env()) => (await handle(get('/', { Cookie: c }), e, now)).status
    expect(await status(cookie, NOW + 399 * DAY)).toBe(200)
    expect(await status(cookie, NOW + 400 * DAY)).toBe(401)
    expect(await status(cookie.replace(/=\d+/, `=${NOW + 999 * DAY}`))).toBe(401)
    expect(await status(cookie.slice(0, -1) + (cookie.endsWith('0') ? '1' : '0'))).toBe(401)
    expect(await status(cookie, NOW, env('baska-bir-uydurma-parola'))).toBe(401)
  })

  it('kullanıldıkça giriş süresi yenilenir', async () => {
    const cookie = cookieOf(await login(PASSWORD))
    const at = (day) => handle(get('/sw.js', { Cookie: cookie }), env(), NOW + day * DAY)
    expect((await at(1)).headers.get('Set-Cookie')).toBeNull()
    expect(cookieOf(await at(40))).toMatch(/^__Host-giris=\d+\./)
  })

  it('parola ayarı yoksa ya da kısaysa site kapalıdır', async () => {
    for (const password of [undefined, '', 'kisa']) {
      const e = { ...env(), SITE_PASSWORD: password }
      expect((await handle(get('/'), e, NOW)).status).toBe(503)
      expect((await login(password ?? '', e)).status).toBe(503)
    }
  })

  it('ayar dosyası her isteği kapıdan geçirir', () => {
    expect(readFileSync('wrangler.jsonc', 'utf8')).toMatch(/^\s*"run_worker_first": true$/m)
  })
})
