// Sabah/akşam dualarının Arapça metnini hadis kitabındaki metinle karşılaştırır.
// Kullanım: node scripts/verify-adhkar.mjs   (ağ gerekir; dosya yazmaz)
//
// Virgülle ayrılan her cümlecik kaynakta aynen bulunmalıdır. Harf farkı hatadır.
// Harfler aynı, hareke farklıysa yalnızca bildirilir: baskılar harekede ayrışabilir.
import { readFileSync } from 'node:fs'

const API = 'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions'
const HISN = 'https://www.hisnmuslim.com/api/ar/27.json'

// Hâkim ve Ahmed hadith-api'de yok; onlar Hısnu'l-Müslim'in Arapçasıyla karşılaştırılır.
// Müslim numaraları derlemenin kendi sırasıdır (2723 = 6908 gibi). Müslim sabah lafzını "aynısını
// söylerdi" diye kısaltır; "bu günün" diye başlayan cümlelerin tamamı Hısnu'l-Müslim'dedir.
const SOURCES = {
  'sabah-aksam-mulk-duasi': ['muslim/6908', 'hisn'],
  'sabaha-aksama-erisme-duasi': ['abudawud/5068', 'ibnmajah/3868'],
  'sayyidul-istigfar': ['bukhari/6306'],
  'af-ve-afiyet-duasi': ['abudawud/5074', 'ibnmajah/3871'],
  'ebu-bekir-duasi': ['abudawud/5067', 'tirmidhi/3392'],
  'korunma-duasi': ['abudawud/5088', 'tirmidhi/3388'],
  'hayy-kayyum-duasi': ['hisn'],
  'fitrat-duasi': ['hisn'],
  'tam-kelimelerle-siginma': ['muslim/6880', 'tirmidhi/3604'],
  'cuveyriye-tesbihi': ['muslim/6913'],
  'kelime-i-tevhid': ['abudawud/5077'],
  'subhanallahi-ve-bihamdihi': ['muslim/6843'],
  'sabah-rizik-ilim-duasi': ['ibnmajah/925'],
  'afiyet-duasi': ['abudawud/5090'],
  'riza-duasi': ['tirmidhi/3389', 'ibnmajah/3870'],
}

const marks = /[\u064B-\u0652\u0670]/g
/** Yazım farklarını (tatvil, vasl elifi, noktalama, tazim ibaresi) eler, harekeyi bırakır. */
const clean = (s) =>
  s
    .replace(/صل[\p{M}]*ى الل[\p{M}]*ه[\p{M}]* ع[\p{M}]*ل[\p{M}]*ي[\p{M}]*ه[\p{M}]* و[\p{M}]*س[\p{M}]*ل[\p{M}]*م[\p{M}]*|ﷺ/gu, ' ')
    .replace(/[\u0640\u200e\u200f]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[^\p{Script=Arabic}\p{M}]+|[،؛؟۔]/gu, ' ')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
const letters = (s) =>
  clean(s).replace(marks, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
// Hareke karşılaştırmasında okunuşu değiştirmeyen yazım alışkanlıkları sayılmaz.
const voweled = (s) =>
  clean(s)
    .replace(/ا\u064E?\u0651/g, '\u0651ا')
    .replace(/ا\u064B/g, '\u064Bا')
    .replace(/ا\u064E/g, 'ا')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\u0652|\u0670/g, '')
    .replace(/\u064E(?=\u0651?ا)/g, '')
    .replace(/\u0650(?=\u0651?ي)/g, '')

async function getJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return JSON.parse((await res.text()).replace(/^\uFEFF/, ''))
}

async function sourceText(ref) {
  if (ref === 'hisn') {
    return Object.values(await getJson(HISN)).flat().map((d) => d.ARABIC_TEXT).join(' ')
  }
  return (await getJson(`${API}/ara-${ref}.json`)).hadiths.map((h) => h.text).join(' ')
}

const data = JSON.parse(readFileSync(new URL('../src/data/daily-recitations.json', import.meta.url), 'utf8'))
let errors = 0
for (const { id } of data.adhkar) {
  const item = data.items.find((i) => i.id === id)
  if (item.type !== 'dhikr') continue
  if (!SOURCES[id]) {
    console.log(`✗ ${id}: kaynak tanımlı değil`)
    errors++
    continue
  }
  const source = (await Promise.all(SOURCES[id].map(sourceText))).join(' ')
  const parts = [item.arabic, item.evening?.arabic].filter(Boolean).flatMap((t) => t.split('،'))
  const missing = parts.filter((p) => !letters(source).includes(letters(p)))
  const vowels = parts.filter((p) => !missing.includes(p) && !voweled(source).includes(voweled(p)))
  errors += missing.length
  console.log(`${missing.length ? '✗' : '✓'} ${id} (${SOURCES[id].join(', ')}): ${parts.length} cümlecik`)
  for (const p of missing) console.log(`    kaynakta yok: ${p.trim()}`)
  for (const p of vowels) console.log(`    harekesi farklı: ${p.trim()}`)
}
if (errors) process.exit(1)
