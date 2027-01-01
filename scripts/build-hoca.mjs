// Hoca için iki yazdırılabilir sayfa üretir: docs/hoca/*.pdf
//
//   node scripts/build-hoca.mjs
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const font = (await readFile(new URL('../src/assets/ScheherazadeNew-Regular.ttf', import.meta.url))).toString('base64')
const ar = (text) => `<b class="ar" lang="ar" dir="rtl">${text}</b>`
const page = (title, body) => `<!doctype html><html lang="tr"><meta charset="utf-8"><title>${title}</title><style>
@font-face { font-family: Kuran; src: url(data:font/woff2;base64,${font}) }
@page { size: A4; margin: 11mm 13mm }
* { box-sizing: border-box } body { margin: 0; font: 10pt/1.32 "Liberation Sans", Arial, sans-serif; color: #111 }
h1 { font-size: 15pt; margin: 0 0 1.5mm } p { margin: 0 0 2mm } ol.how { margin: 0 0 2.5mm; padding-left: 5mm }
table { width: 100%; border-collapse: collapse } th, td { border: .3mm solid #888; padding: 1mm 1.6mm; vertical-align: middle; text-align: left }
th { background: #eee; font-size: 9pt } .ar { font: 15pt/1.15 Kuran; white-space: nowrap; margin: 0 .6mm }
.list td { font-size: 9.8pt } .list .n { width: 7mm; text-align: center } .list .box { width: 15mm; text-align: center; font-size: 13pt } .list .fix { width: 44mm }
.g { display: inline-block; white-space: nowrap; margin-right: 3.5mm }
.head td { background: #f5f5f5; font-weight: bold }
.sounds { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm } .sounds td, .sounds th { text-align: center; padding: 0 1mm; height: 15.4mm } .sounds th { height: 8mm }
.sounds .ar { font-size: 24pt; line-height: 1.5 } .sounds .n { width: 9mm; font-weight: bold }
.foot { margin-top: 2.5mm; font-size: 9pt }
</style>${body}</html>`

const GROUPS = [
  ['Öğretim sırası', [
    `Harfler alfabe sırasıyla değil, Kur’an’da sık geçenler önce gelecek biçimde öğretilebilir:<br>${['ا ل م ن', 'ه ى و ر', 'ب ف ع د', 'ت ك ق س', 'ح ذ ش ط', 'ج خ ص ز', 'ض ث غ ظ'].map((g, i) => `<span class="g">${i + 1}) ${ar(g)}</span>`).join(' ')}`,
    'Üstün, esre ve ötre, 28 harfin bitmesi beklenmeden ilk dört harfle birlikte öğretilebilir.',
    'Harflerden sonraki sıra uygundur: cezim, sakin ra, yuvarlak te, hemze, uzatma harfleri, şedde, tenvin, med işareti, elif lâm, Allah lafzı, zamir, vakf, durak işaretleri, hurûf-ı mukattaa.',
  ]],
  ['Kitapların ayrıldığı yerler', [
    `Şemsî harfler on dörttür: ${ar('ت ث د ذ ر ز س ش ص ض ط ظ ل ن')} (Bir ders kitabı ${ar('ث')} ve ${ar('ن')} harflerini saymamış.)`,
    `Üstünde med işareti (${ar('◌ٓ')}) olan harf 4 elif uzatılır. (Bir kitap “2 veya 4” diyor. Yeni başlayan kaç elif uzatmalı?)`,
    `Kalın harfin esresi “ı” ile “i” arası okunur: ${ar('صِ')} İki esresi de “ın” ile “in” arasıdır: ${ar('صٍ')} (Bir kitap iki esreye yalnızca “ın” diyor.)`,
  ]],
  ['Kaynakta açık anlatımını bulamadıklarımız', [
    `Kısa hemze ${ar('ء')} vavın, noktasız bir dişin ya da bir çizginin üstünde de yazılsa aynı sesle okunur. Cezimli elif de uzatma harfi değil, hemzedir.`,
    'Esreli lâmdan sonra elif lâm takısının elifi yazılmaz (örnek: Mâûn 4, ikinci kelime); takının lâmı yine kamerî ve şemsî kuralına göre okunur.',
    `Çekerle (${ar('◌ٖ')}) biten kelimede durulunca son harf cezimli okunur.`,
    'Hûd 42’de, altında küçük mim olan cezimli be okunmaz; sonraki mime katılır.',
    'Hümeze 2’nin başındaki küçük nun yalnızca önceki ayete bağlanınca okunur; 1. ayetin sonunda durulursa okunmaz.',
  ]],
  ['Durak işaretleri (tek kaynaktan alındı)', [
    `${ar('م')} mutlaka durulur. ${ar('لا')} ayet sonu dışında durulmaz.`,
    `${ar('ط')} ${ar('ج')} ${ar('قف')} ${ar('ع')} durmak da geçmek de olur, durmak daha iyidir.`,
    `${ar('ز')} ${ar('ص')} ${ar('ق')} durmak da geçmek de olur, geçmek daha iyidir.`,
  ]],
]
let n = 0
const checklist = page('Kur’an okuma dersi: hoca kontrol listesi', `
<h1>Kur’an okuma dersi: hoca kontrol listesi</h1>
<p>Okumayı sıfırdan öğrenen bir yetişkin için ders sırası hazırlandı. Bilgiler MEB ve Diyanet kitaplarından alındı. Her satır için
<b>Doğru</b> ya da <b>Yanlış</b> kutusunu işaretleyin; yanlışsa doğrusunu yazın. Emin olmadığınız satırı boş bırakın.</p>
<table class="list"><tr><th></th><th>Cümle</th><th>Doğru</th><th>Yanlış</th><th>Düzeltme</th></tr>
${GROUPS.map(([title, rows]) => `<tr class="head"><td colspan="5">${title}</td></tr>${rows.map((r) => `<tr><td class="n">${++n}</td><td>${r}</td><td class="box">☐</td><td class="box">☐</td><td class="fix"></td></tr>`).join('')}`).join('')}
</table><p class="foot">Eklemek istedikleriniz:</p>`)

const LETTERS = [...'ابتثجحخدذرزسشصضطظعغفقكلمنوهى']
const block = (from) => `<table><tr><th></th><th>Harfin adı</th><th>Üstün</th><th>Esre</th><th>Ötre</th></tr>${LETTERS.slice(from, from + 14).map((c, i) =>
  `<tr><td class="n">${from + i + 1}</td>${['', '\u064e', '\u0650', '\u064f'].map((m) => `<td>${ar(c + m)}</td>`).join('')}</tr>`).join('')}</table>`
const sounds = page('Kur’an harfleri: 112 kısa ses için okuma listesi', `
<h1>Kur’an harfleri: 112 kısa ses için okuma listesi</h1>
<ol class="how"><li>Sessiz bir odada, telefonu ağzınızdan bir karış uzakta tutarak tek kayıt yapın.</li>
<li>Her satıra numarasını söyleyerek başlayın. Sonra soldan sağa dört ses okuyun: <b>harfin adı</b>, üstünlü, esreli, ötreli.</li>
<li>Her sesten sonra iki saniye susun. Harekeli sesleri kısa okuyun, uzatmayın. Yanlış olursa o satırı numarasıyla baştan okuyun.</li></ol>
<div class="sounds">${block(0)}${block(14)}</div>
<p class="foot">Kayıt yalnızca öğrencinin kendi telefonunda kullanılır, internette yayımlanmaz. Başka bir kullanım için ayrıca yazılı izniniz istenir.</p>`)

const browser = await chromium.launch()
for (const [name, html] of [['kontrol-listesi', checklist], ['okuma-listesi', sounds]]) {
  const tab = await browser.newPage()
  await tab.setContent(html)
  await tab.evaluate(() => document.fonts.ready)
  await tab.pdf({ path: fileURLToPath(new URL(`../docs/hoca/${name}.pdf`, import.meta.url)), preferCSSPageSize: true })
}
await browser.close()
console.log(`kontrol satırı ${n}, ses ${LETTERS.length * 4}`)
