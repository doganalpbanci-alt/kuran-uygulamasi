// Anlam listesinin onay sayfası: docs/hoca/anlam-kontrol.pdf
//
//   node scripts/build-hoca-anlam.mjs [--yazili]
//
// Kaynağı src/data/anlam.json. Kelimeler yalnızca sure, ayet ve sırayla yazılır. --yazili: kelimenin yazısı da olan
// sayfa; metin paketinden gelir, depoya konmaz, .cache/hoca/ altına yazılır.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { json, readPack } from './lib/okuma-verisi.mjs'
import { summarize } from './lib/anlam.mjs'

const written = process.argv.includes('--yazili')
const pack = written ? readPack() : null
const data = json('src/data/anlam.json')
const names = new Map(json('src/data/index.json').entries.map((e) => [String(e.id), e.name]))
const font = written ? (await readFile(new URL('../src/assets/ScheherazadeNew-Regular.ttf', import.meta.url))).toString('base64') : ''

const SHORT = {
  tekin: 'Tekin', mufredat: 'Müfredât', kubbealti: 'Kubbealtı', ibnkuteybe: 'İbn Kuteybe',
  sirac: 'es-Sirâc', sihah: 'es-Sıhâh', lane: 'Lane', salmone: 'Salmoné',
}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const order = (ref) => ref.split(':').reduce((n, x) => n * 1000 + Number(x), 0)

/** "Nâs 1/4, 2/2": ayet/kelime sırası, aynı sure bir kez yazılır. */
function place(refs) {
  const bySurah = Map.groupBy(refs, (r) => r.split(':')[0])
  return [...bySurah].map(([s, list]) => `<b>${names.get(s)}</b> ${list.map((r) => r.split(':').slice(1).join('/')).join(', ')}`).join('<br>')
}
const arabic = (ref) => {
  const [s, a, w] = ref.split(':')
  return `<div class="ar" lang="ar" dir="rtl">${pack.verses[`${s}:${a}`][w - 1].trim()}</div>`
}
const quotes = (r) => r.kaynak.map((q) => `<span class="q"><i>${SHORT[q.k]}:</i> ${esc(q.alinti)}</span>`).join(' ')

function row(r) {
  const meaning = r.karsilik ? `<b>${esc(r.karsilik)}</b>` : '<span class="off">gizli</span>'
  const together = r.birlikte ? `<div class="s">${r.birlikte.map((x) => x.split(':')[2]).join(', ')}. kelimeyle birlikte</div>` : ''
  const extra = [r.soru && `<div class="ask">Soru: ${esc(r.soru)}</div>`, !r.soru && r.neden && `<div class="s">${esc(r.neden)}</div>`, r.not && `<div class="s">Not: ${esc(r.not)}</div>`]
  return `<tr><td>${written ? arabic(r.yer[0]) : ''}${place(r.yer)}</td><td>${meaning}${together}</td><td>${quotes(r)}${extra.filter(Boolean).join('')}</td><td class="box">☐</td><td class="fix"></td></tr>`
}
const all = [...data.kelimeler, ...data.zamirler].sort((a, b) => order(a.yer[0]) - order(b.yer[0]))
const groups = [
  ['1. Önce bunlar: kaynakların ayrıldığı kelimeler', 'Uygulamada gizli. Hangi karşılık öğretilmeli? Cevabı son sütuna yazın; emin değilseniz boş bırakın.', all.filter((r) => r.soru)],
  ['2. Notu olan karşılıklar', 'Kaynaklar uyuşuyor, ama açıklama gerektiren bir nokta var.', all.filter((r) => r.durum === 'uygun' && r.not)],
  ['3. Kaynakların uyuştuğu karşılıklar', 'Doğruysa kutuyu işaretleyin.', all.filter((r) => r.durum === 'uygun' && !r.not)],
  ['4. Karşılığı verilmeyenler', 'Türkçede çoğu ekle karşılanıyor. Bilgi içindir; yazmanız gerekmez.', all.filter((r) => r.durum === 'gizli' && !r.soru)],
]
const head = '<tr><th class="p">Yer (ayet/kelime)</th><th class="m">Karşılık</th><th>Kaynaklarda</th><th>Doğru</th><th>Düzeltme</th></tr>'
const tables = groups.map(([title, text, list]) => `<h2>${title} (${list.length})</h2><p>${text}</p><table><thead>${head}</thead>${list.map(row).join('')}</table>`).join('')
const shifted = data.kopru.filter((r) => r.tur === 'kaymış').map((r) => `<li><b>${esc(r.turkce)}</b>: ${esc(r.not)}</li>`).join('')
const affixes = data.ekler.filter((r) => r.durum === 'uygun').map((r) => `<li>Baştaki <b>${esc(r.ad)}</b> eki: <b>${esc(r.karsilik)}</b> (${r.yer.length} yerde)</li>`).join('')
const meaningOf = new Map(data.kelimeler.map((r) => [r.id, r]))
const bridges = data.kopru.filter((r) => r.tur === 'köprü').map((r) => {
  const [first] = r.kayit.map((id) => meaningOf.get(id))
  return `<span class="b"><b>${esc(r.turkce)}</b>${r.eski ? '*' : ''} → ${esc(first.karsilik)} <small>(${names.get(first.yer[0].split(':')[0])} ${first.yer[0].split(':').slice(1).join('/')})</small></span>`
}).join(' ')
const c = summarize(data)

const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>İlk sureler: anlam onay sayfası</title><style>
${written ? `@font-face { font-family: Kuran; src: url(data:font/ttf;base64,${font}) } .ar { font: 15pt/1.8 Kuran }` : ''}
@page { size: A4; margin: 11mm 12mm }
* { box-sizing: border-box } body { margin: 0; font: 9.2pt/1.35 "Liberation Sans", Arial, sans-serif; color: #111 }
h1 { font-size: 15pt; margin: 0 0 1.5mm } h2 { font-size: 11.5pt; margin: 5mm 0 .8mm; break-after: avoid } p { margin: 0 0 1.8mm } h2 + p { break-after: avoid }
ol, ul { margin: 0 0 2mm; padding-left: 5mm } table { width: 100%; border-collapse: collapse; table-layout: fixed }
th, td { border: .3mm solid #888; padding: .9mm 1.5mm; vertical-align: top; text-align: left; overflow-wrap: anywhere }
th { background: #eee; font-size: 8.6pt } tr { break-inside: avoid } .p { width: 30mm } .m { width: 31mm }
th:nth-child(4) { width: 13mm } th:nth-child(5) { width: 36mm } .box { text-align: center; font-size: 13pt; vertical-align: middle }
.q { display: block } .s { color: #444; font-size: 8.4pt } .ask { font-weight: bold; margin-top: .6mm } .off { color: #666; font-style: italic } .b { display: inline-block; vertical-align: top; width: 60mm } .foot { margin-top: 3mm; font-size: 8.4pt }
</style>
<h1>İlk sureler: anlam onay sayfası</h1>
<p>Öğrenci Fâtiha’nın ve Fîl’den Nâs’a kadar on surenin kelimelerini öğrenecek. Karşılıklar aşağıdaki kitaplardan alındı; yanlış ya da
öğrenciyi yanıltacak olanı bulmanızı rica ediyoruz. Arapça anlam alanınız değilse bilen birine gösterebilirsiniz.</p>
<ol><li>“Fîl 3/4”, Fîl suresinin 3. ayetinin 4. kelimesidir (sağdan sayılır). Fâtiha’da besmele 1. ayettir.</li>
<li>Karşılık, o ayetteki anlamdır; baştaki ve sondaki ekler (ve, el, onların…) çoğunlukla katılmamıştır.</li>
<li>Doğruysa kutuyu işaretleyin, değilse son sütuna doğrusunu yazın.</li></ol>
<p>${c.madde} sözlük maddesi: ${c.uygun} uygun, ${c.kismen} bazı yerlerde uygun, ${c.gizli} gizli.</p>
${tables}
<h2>5. Türkçede anlamı kaymış kelimeler</h2><p>Öğrenciye ayrıca söylenecek; eklemek istediğiniz varsa yazın.</p><ul>${shifted}</ul>
<h2>6. Türkçede yaşayan akrabalar</h2><p>Soldaki Türkçe kelime, sağdaki anlamı hatırlatmak için kullanılacak. Yanlış ya da yanıltıcı olanın üstünü çizin. (*) Eski metinlerde geçen, bugün az bilinen kelime.</p><p>${bridges}</p>
<h2>7. Ekler</h2><ul>${affixes}</ul>
<p class="foot">${Object.entries(data.sources).map(([k, s]) => `<b>${SHORT[k]}</b>: ${esc(s.title)}`).join('. ')}. Arapça kaynakların sözleri Latin harfleriyle yazıldı.</p></html>`

const out = new URL(written ? '../.cache/hoca/' : '../docs/hoca/', import.meta.url)
await mkdir(out, { recursive: true })
const path = fileURLToPath(new URL('anlam-kontrol.pdf', out))
const browser = await chromium.launch()
const tab = await browser.newPage()
await tab.setContent(html)
await tab.evaluate(() => document.fonts.ready)
await tab.pdf({ path, preferCSSPageSize: true })
await browser.close()
console.log(`${groups.map(([, , l]) => l.length).join(' + ')} satır → ${path}`)
