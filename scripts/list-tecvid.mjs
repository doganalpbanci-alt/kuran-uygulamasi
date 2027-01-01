// İlk 11 surede (Fâtiha, Fîl–Nâs) tecvid gerektiren yerleri adresle listeler:
//
//   node scripts/list-tecvid.mjs [paket.json] > docs/ILK-11-SURE-TECVID.md
//
// Hesap scripts/lib/tecvid.mjs'tedir. Aynı hesaptan ekrandaki işaretler: node scripts/build-sureler.mjs
import { readPack } from './lib/okuma-verisi.mjs'
import { readCorpus } from './lib/sources.mjs'
import { KINDS, findPlaces } from './lib/tecvid.mjs'

const { found, signs } = findPlaces(readPack(process.argv[2]), await readCorpus())
const total = (...kinds) => kinds.reduce((n, k) => n + found.get(k).length, 0)
console.log(`# İlk 11 surede tecvid gerektiren yerler

Fâtiha ve Fîl–Nâs (105–114). Adres \`sure:ayet:kelime\`dir; \`1-2\` iki kelimenin birleştiği yeri gösterir.
Kaynak: Diyanet, Tecvidli Elifbâ – Kur’an Öğreniyorum (2025); sayfalar tabloda. Ayet sonunda durulduğu, ayet
içinde durulmadığı varsayılır. Başka yerde durulursa o yerin kuralı değişir.
107:4:2 elifsiz yazılan takıyı taşır (esreli lâmdan sonra); elif lâm satırlarına alınmadı, hocaya sorulacak.
Listede olmayanlar: medd-i tabiî, sakin mimin izharı (s. 38) ve ranın kalın ya da ince okunduğu yerler (s. 29).

Bu dosya \`node scripts/list-tecvid.mjs > docs/ILK-11-SURE-TECVID.md\` ile üretilir; onaylı metin paketi gelince
yeniden üretilmelidir. Derste kural adı sorulmaz: bu yerler işaretlenir ve kâri taklit edilir.

- İhfâ, iklâb ve idğam (sakin nun ve tenvin kaynaklı): **${total('ihfâ', 'iklâb', 'idğam me‘al gunne', 'idğam bilâ gunne')}** yer
- Med işareti (U+0653): **${signs}**; muttasıl, munfasıl ve lâzım toplamı: **${total('medd-i muttasıl', 'medd-i munfasıl', 'medd-i lâzım')}**

| Kural | Ne zaman | Sayfa | Sayı | Yerler |
|---|---|---|---|---|
${KINDS.map(([k, page, when]) => `| ${k} | ${when} | ${page} | ${found.get(k).length} | ${found.get(k).join(', ') || '—'} |`).join('\n')}`)
