// Diyanet'in Word dosyasını açık kopyayla ayet ayet, karakter karakter
// karşılaştırır:  node scripts/compare-diyanet.mjs <dosya.docx>
// Çıkış kodu: 0 = 6.236 ayet aynı, 1 = fark var.
import { readFile } from 'node:fs/promises'
import { describeDiff, readDiyanet } from './lib/diyanet.mjs'
import { docxText } from './lib/docx.mjs'
import { readGuide } from './lib/sources.mjs'

const file = process.argv[2]
if (!file) {
  console.error('Kullanım: node scripts/compare-diyanet.mjs <dosya.docx>')
  process.exit(2)
}

const { text, symbols } = docxText(await readFile(file))
const guide = await readGuide()
const { diffs, headings, numbers } = readDiyanet(text, guide)

for (const d of diffs) console.log(`${describeDiff(d)}\n`)
console.log(`Ayet dışı parça (sure adı, besmele): ${headings.length}`)
for (const h of headings.slice(0, 5)) console.log(`  ${h.before} öncesi: ${h.text}`)
console.log(`Ayet sonunda numarası tutan: ${numbers.ok}, tutmayan: ${numbers.wrong}`)
if (symbols) console.log(`Yazı tipi simgesi (atlandı): ${symbols}`)
console.log(`Karşılaştırılan ayet: ${guide.size}\nAynı: ${guide.size - diffs.length}\nFarklı: ${diffs.length}`)
process.exit(diffs.length ? 1 : 0)
