// Diyanet'in Word dosyasından telefona yüklenecek metin paketini üretir:
//
//   node scripts/build-package.mjs <dosya.docx> [--gerekce farklar.json] [--onayla]
//   node scripts/build-package.mjs --deneme      (Word yerine açık kopya; onaylanamaz)
//
// Paket .cache/paket/ altına yazılır ve depoya girmez. --onayla, yalnızca
// bütün denetimler geçtiyse paketin özetini src/data/packages.json'a yazar;
// uygulama yalnızca bu özete uyan dosyayı kabul eder.
//
// farklar.json: compare-diyanet.mjs'in listelediği her madde için, köşeli
// ayraçtaki anahtarla gerekçe: {"2:259": "basılı mushafta da böyle"}. Metin
// her zaman Word'den alınır; gerekçe metni değiştirmez.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { readDiyanet } from './lib/diyanet.mjs'
import { docxText } from './lib/docx.mjs'
import { readCorpus, readGuide, readTanzil, sha256 } from './lib/sources.mjs'
import { splitAll, verifyPackage } from './lib/verify.mjs'
import { RULES } from './lib/compare.mjs'

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    gerekce: { type: 'string' },
    onayla: { type: 'boolean' },
    deneme: { type: 'boolean' },
  },
})
if (opt.deneme ? opt.onayla || positionals.length : positionals.length !== 1) {
  console.error('Kullanım: node scripts/build-package.mjs <dosya.docx> [--gerekce farklar.json] [--onayla] | --deneme')
  process.exit(2)
}

const [guide, tanzil, corpus] = await Promise.all([readGuide(), readTanzil(), readCorpus()])
let { verses } = guide
let docxSha256 = null
let accepted = {}
if (!opt.deneme) {
  const buffer = await readFile(positionals[0])
  docxSha256 = sha256(buffer)
  const result = readDiyanet(docxText(buffer), guide.verses, guide.names)
  verses = result.verses
  const reasons = opt.gerekce ? JSON.parse(await readFile(opt.gerekce, 'utf8')) : {}
  const open = result.issues.filter(({ key, blocking }) => blocking || !reasons[key]?.trim())
  if (open.length) {
    for (const { key, text } of open) console.error(`[${key}] ${text}\n`)
    console.error(`Gerekçesiz ya da geçilemez madde: ${open.length}. Paket üretilmedi.`)
    process.exit(1)
  }
  accepted = Object.fromEntries(result.issues.map(({ key }) => [key, reasons[key]]))
}

const pack = {
  type: 'quran-app-package',
  kind: 'metin',
  format: 1,
  version: new Date().toISOString().slice(0, 10) + (opt.deneme ? '-deneme' : ''),
  source: opt.deneme
    ? 'DENEME: github.com/alperenugus/Kuran'
    : 'Diyanet İşleri Başkanlığı, Kur’an-ı Kerim Word dosyası',
  verses: Object.fromEntries(splitAll(verses, corpus)),
}
const report = verifyPackage(pack, { tanzil, corpus })

console.log(`Ayet: ${report.verses} · kelime: ${report.words}`)
console.log(`Word’de gerekçeyle kabul edilen madde: ${Object.keys(accepted).length}`)
console.log('Tanzil ile kuralla açıklanan yazım farkları:')
for (const [code, n] of Object.entries(report.rules)) console.log(`  ${String(n).padStart(5)}  ${RULES[code]}`)
console.log(`Tek tek açıklanan okunuş farkı: ${report.explained.length} ayet (${report.explained.join(', ')})`)
console.log(`Elif dışında harf farkı: ${report.letterDiffs.length} ayet, hepsi açıklanmış`)
console.log(`Açıklanamayan: ${report.problems.length}`)
if (report.problems.length) {
  for (const p of report.problems.slice(0, 50)) console.error(`  ${p}`)
  console.error('Paket üretilmedi.')
  process.exit(1)
}

const dir = new URL('../.cache/paket/', import.meta.url)
await mkdir(dir, { recursive: true })
const text = JSON.stringify(pack)
// Ad özeti taşır: sonradan üretilen paket, onaylanmış dosyanın üstüne yazamaz.
const out = new URL(`kuran-metin-paketi-${pack.version}-${sha256(text).slice(0, 8)}.json`, dir)
await writeFile(out, text)
console.log(`\nPaket: ${fileURLToPath(out)}\nsha256: ${sha256(text)}`)

if (opt.onayla) {
  const manifestUrl = new URL('../src/data/packages.json', import.meta.url)
  const manifest = JSON.parse(await readFile(manifestUrl, 'utf8'))
  manifest.metin = {
    version: pack.version,
    sha256: sha256(text),
    verses: report.verses,
    words: report.words,
    docxSha256,
    acceptedDifferences: accepted,
  }
  await writeFile(manifestUrl, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log('Özet src/data/packages.json dosyasına yazıldı.')
}
