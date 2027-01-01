// Sitenin kapısı: uygulamanın hiçbir dosyası parola girilmeden verilmez.
// Parola, Cloudflare'deki SITE_PASSWORD gizli ayarındadır; depoda durmaz.
// Ayar yoksa ya da kısaysa site herkese kapalıdır.
const MIN_PASSWORD = 16
const COOKIE = '__Host-giris'
const DAY = 86400
// Tarayıcılar çerezi en çok 400 gün tutar. Kullanıldıkça yenilenir.
const LIFETIME = 400 * DAY
const RENEW_BELOW = 370 * DAY

// Telefona kurulum bu dosyaları çerezsiz ister; içlerinde metin yoktur.
const OPEN_FILES = new Set([
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/pwa-64x64.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/maskable-icon-512x512.png',
])

const encoder = new TextEncoder()

async function sign(password, text) {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(text)))
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Süre, ilk farkın yerini ele vermesin diye hep sona kadar bakılır.
function sameText(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function newCookie(password, now) {
  const expires = now + LIFETIME
  const value = `${expires}.${await sign(password, `giris:${expires}`)}`
  return `${COOKIE}=${value}; Max-Age=${LIFETIME}; Path=/; Secure; HttpOnly; SameSite=Lax`
}

/** Geçerli girişin kalan süresi (saniye); giriş yoksa 0. */
async function timeLeft(request, password, now) {
  const cookies = (request.headers.get('Cookie') ?? '').split(';').map((c) => c.trim())
  const value = cookies.find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const match = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(value ?? '')
  if (!match || Number(match[1]) <= now) return 0
  return sameText(match[2], await sign(password, `giris:${match[1]}`)) ? Number(match[1]) - now : 0
}

const page = (status, body) =>
  new Response(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Giriş</title>
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#faf7ef;color:#1d2521;font:17px system-ui,sans-serif}
main{width:min(20rem,86vw)}h1{font-size:1.4rem}label{display:block;margin-bottom:.4rem}
input,button{box-sizing:border-box;width:100%;min-height:3rem;border-radius:.8rem;font:inherit}
input{padding:0 .9rem;border:1px solid #0f4c3a66;background:#fff;color:inherit}
button{margin-top:.8rem;border:0;background:#0f4c3a;color:#fff}</style></head><body><main>${body}</main></body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    },
  )

const loginPage = (status, wrong = false) =>
  page(
    status,
    `<h1>Giriş</h1><form method="post" action="/giris"><label for="p">Parola</label>
<input id="p" name="parola" type="password" autocomplete="current-password" required autofocus>
${wrong ? '<p role="alert">Parola yanlış. Yeniden dene.</p>' : ''}<button>Aç</button></form>`,
  )

const goHome = (cookie) =>
  new Response(null, {
    status: 303,
    headers: { Location: '/', 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) },
  })

export async function handle(request, env, now = Math.floor(Date.now() / 1000)) {
  const { pathname } = new URL(request.url)
  const reading = request.method === 'GET' || request.method === 'HEAD'
  if (reading && OPEN_FILES.has(pathname)) return env.ASSETS.fetch(request)

  const password = env.SITE_PASSWORD ?? ''
  if (password.length < MIN_PASSWORD) {
    return page(503, `<h1>Site kapalı</h1><p>SITE_PASSWORD ayarı yok ya da ${MIN_PASSWORD} karakterden kısa.</p>`)
  }

  if (pathname === '/giris' && request.method === 'POST') {
    const form = await request.formData().catch(() => null)
    const given = form?.get('parola')
    // İmzalar karşılaştırılır: uzunlukları eşit olduğundan parolanınki belli olmaz.
    const right =
      typeof given === 'string' && given.length <= 200 && given.trim() !== '' &&
      sameText(await sign(password, 'parola:' + given.trim()), await sign(password, 'parola:' + password))
    return right ? goHome(await newCookie(password, now)) : loginPage(401, true)
  }
  if (!reading) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })

  const left = await timeLeft(request, password, now)
  if (pathname === '/giris') return left ? goHome() : loginPage(200)
  if (!left) {
    // Veri isteğine sayfa dönülmez: uygulama onu ayet verisi sanmamalı.
    return request.headers.get('Accept')?.includes('text/html')
      ? loginPage(401)
      : new Response('Giriş gerekli', { status: 401, headers: { 'Cache-Control': 'no-store' } })
  }

  const asset = await env.ASSETS.fetch(request)
  const response = new Response(asset.body, asset)
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  response.headers.set('Cache-Control', 'private, no-cache')
  if (left < RENEW_BELOW) response.headers.append('Set-Cookie', await newCookie(password, now))
  return response
}

export default { fetch: (request, env) => handle(request, env) }
