// Hoca için sure kontrol sayfası: docs/hoca/sure-kontrol.pdf
//
//   node scripts/build-hoca-sure.mjs [--yazili]
//
// Hangi surenin hangi ayetinde, hangi kelimede neye bakılacağı tecvid listesinden (src/data/ilk-sureler.json) üretilir.
// Kelimeler yalnızca sırasıyla yazılır. --yazili: kelimenin yazısı da olan sayfa; metin paketinden gelir, depoya
// konmaz, .cache/hoca/ altına yazılır.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { json, readPack } from './lib/okuma-verisi.mjs'

const written = process.argv.includes('--yazili')
const pack = written ? readPack() : null
const data = json('src/data/ilk-sureler.json')
const names = new Map(json('src/data/index.json').entries.map((e) => [String(e.id), e.name]))
const font = written ? (await readFile(new URL('../src/assets/ScheherazadeNew-Regular.ttf', import.meta.url))).toString('base64') : ''

const verses = Object.entries(data.verses)
let rows = ''
let count = 0
for (const [key, { places, letters }] of verses) {
  const [surah, verse] = key.split(':')
  if (verse === '1') rows += `<tr class="head"><td colspan="5">${names.get(surah)} suresi (${surah})</td></tr>`
  // Aynı kelimedeki yerler tek satırda toplanır: "3-4: ihfâ; 4: kalkale".
  const groups = new Map()
  for (const [kind, from, , to] of [...places].sort((a, b) => a[1] - b[1] || a[3] - b[3])) {
    const at = from === to ? `${from}` : `${from}-${to}`
    groups.set(at, [...(groups.get(at) ?? []), data.kinds[kind]])
    count++
  }
  const text = written ? `<div class="ar" lang="ar" dir="rtl">${pack.verses[key].join('')}</div>` : ''
  rows += `<tr><td class="n">${verse}</td><td>${text}${[...groups].map(([at, kinds]) => `<span class="p"><b>${at}</b> ${kinds.join(', ')}</span>`).join(' ') || '<span class="p">işaretli yer yok</span>'}</td><td class="w">${letters.length}</td><td class="box">☐</td><td class="fix"></td></tr>`
}
const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>İlk sureler: hoca kontrol sayfası</title><style>
${written ? `@font-face { font-family: Kuran; src: url(data:font/ttf;base64,${font}) } .ar { font: 15pt/1.9 Kuran; margin-bottom: 1mm }` : ''}
@page { size: A4; margin: 11mm 13mm }
* { box-sizing: border-box } body { margin: 0; font: 9.6pt/1.35 "Liberation Sans", Arial, sans-serif; color: #111 }
h1 { font-size: 15pt; margin: 0 0 1.5mm } p { margin: 0 0 2mm } ol { margin: 0 0 2.5mm; padding-left: 5mm }
table { width: 100%; border-collapse: collapse } th, td { border: .3mm solid #888; padding: 1mm 1.6mm; vertical-align: middle; text-align: left }
th { background: #eee; font-size: 9pt } tr { break-inside: avoid } .head { break-after: avoid } .head td { background: #f5f5f5; font-weight: bold }
.n, .w { width: 11mm; text-align: center } .box { width: 13mm; text-align: center; font-size: 13pt } .fix { width: 46mm }
.p { display: inline-block; margin-right: 3.5mm } .foot { margin-top: 2.5mm; font-size: 9pt }
</style>
<h1>İlk sureler: hoca kontrol sayfası</h1>
<p>Öğrenci Fâtiha’yı ve Fîl’den Nâs’a kadar on sureyi kâri kaydını taklit ederek okudu. Uygulama aşağıdaki yerleri işaretledi;
öğrenciye kural adı öğretilmedi.</p>
<ol><li>Öğrenci ayeti yüzünden okusun. Ayet sonunda durur, ayetin içinde durmaz.</li>
<li>Kalın yazılan sayı, kelimenin ayetteki sırasıdır (sağdan başlar); “3-4” iki kelimenin birleştiği yerdir. O yerde yazan okuyuşa bakın.</li>
<li>Ayet doğruysa kutuyu işaretleyin. Yanlışsa ya da işaretli yer listede yanlış yazılmışsa son sütuna yazın.</li></ol>
<table><tr><th>Ayet</th><th>Kelime ve bakılacak yer</th><th>Kelime sayısı</th><th>Doğru</th><th>Düzeltme</th></tr>${rows}</table>
<p class="foot">Toplam ${verses.length} ayet, ${count} yer. Kaynak: ${data.source}. Liste hesapla çıkarıldı; yanlış ya da eksik gördüğünüz yeri yazın.
Listede olmayanlar: medd-i tabiî, sakin mimin izharı ve ranın kalın ya da ince okunduğu yerler.</p></html>`

const out = new URL(written ? '../.cache/hoca/' : '../docs/hoca/', import.meta.url)
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const tab = await browser.newPage()
await tab.setContent(html)
await tab.evaluate(() => document.fonts.ready)
await tab.pdf({ path: fileURLToPath(new URL('sure-kontrol.pdf', out)), preferCSSPageSize: true })
await browser.close()
console.log(`${verses.length} ayet, ${count} yer → ${fileURLToPath(new URL('sure-kontrol.pdf', out))}`)
