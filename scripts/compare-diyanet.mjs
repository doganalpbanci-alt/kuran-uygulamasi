// Diyanet'in Word dosyasını açık kopyayla ayet ayet, karakter karakter
// karşılaştırır:  node scripts/compare-diyanet.mjs <dosya.docx>
// Çıkış kodu: 0 = 6.236 ayet aynı ve açıklanacak hiçbir şey yok, 1 = var.
import { readFile } from 'node:fs/promises'
import { readDiyanet } from './lib/diyanet.mjs'
import { docxText } from './lib/docx.mjs'
import { readGuide } from './lib/sources.mjs'

const file = process.argv[2]
if (!file) {
  console.error('Kullanım: node scripts/compare-diyanet.mjs <dosya.docx>')
  process.exit(2)
}

const guide = await readGuide()
const { issues, notes } = readDiyanet(docxText(await readFile(file)), guide.verses, guide.names)
for (const { key, text } of issues) console.log(`[${key}] ${text}\n`)
for (const note of notes) console.log(note)
const different = issues.filter((i) => guide.verses.has(i.key)).length
console.log(`Karşılaştırılan ayet: ${guide.verses.size}`)
console.log(`Aynı: ${guide.verses.size - different}\nFarklı: ${different}`)
console.log(`Ayet metni dışında açıklanacak: ${issues.length - different}`)
process.exit(issues.length ? 1 : 0)
