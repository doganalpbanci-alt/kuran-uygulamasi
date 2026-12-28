# Türkiye yazımı: paket ve doğrulama

Uygulama bugün Medine yazımıyla gelir. Türkiye yazımı, kullanıcının bir kez yüklediği **metin
paketinden** okunur. Gerekçe: [KAYNAKLAR.md](KAYNAKLAR.md).

## Paketi üretmek (P oturumu)
```bash
node scripts/compare-diyanet.mjs <dosya.docx>            # ayet ayet, karakter karakter fark listesi
node scripts/build-package.mjs <dosya.docx>              # denetler, .cache/paket/ altına yazar
npm run build && node scripts/screenshot-package.mjs     # Fâtiha ve Bakara telefon görüntüsü
node scripts/build-package.mjs <dosya.docx> --onayla     # özeti src/data/packages.json'a yazar
```
- Asıl kaynak Word'dür. Açık kopya yalnızca ayet sınırını bulmaya ve iki anlamlı kodları
  (ör. U+06DC: ط durağı ya da sekte sîni) ayırmaya yarar.
- Word açık kopyadan ayrılıyorsa paket üretilmez. Her fark için gerekçe `--gerekce farklar.json`
  (`{"2:259": "gerekçe"}`) ile verilir; metin yine Word'den alınır.
- Farktan sayılmayanlar: yaslama uzatması, görünmez denetimler, Hamdullah/standart kod farkı, aynı
  harfteki işaretlerin yazılış sırası.
- `--onayla`dan sonra commit ve yayın gerekir. Paket dosyasının kendisi **commit edilmez**.
- Aynı gün aynı Word'den üretilen paket birebir aynıdır. Sürüm tarihi içerdiği için başka gün
  üretilenin özeti farklıdır: kullanıcıya, onaylanan dosyanın kendisi verilir.

## Doğruluk kapısı
| Kapı | Ne yakalar |
|---|---|
| Word karşılaştırması | Kaynaktan farklı her karakter |
| Tanzil ile okunuş karşılaştırması | Harf, hareke, şedde ve uzunluk hatası (iki yazım ortak ses dizisine çevrilir) |
| İç tutarlılık | Harekesiz ve cezimsiz kalmış harf, fazla boşluk |
| Kelime sınırı | 77.429 kelimenin hepsinin karşılığı; parçaların birleşimi metnin aynısı |
| SHA-256 (uygulamada) | Onaylanandan tek bayt farklı dosya; her açılışta yeniden denetlenir |

**Tanzil'in göremediği:** baştaki elifin harekesi (275 yer), med işareti, secavend ve küçük nûn.
Bunları yalnızca Word karşılaştırması denetler.

## Ölçümler (açık kopya, `ccc6caa`; 2026-12-28)
- 6.236 ayet, 77.429 kelime; açıklanamayan fark 0.
- Kelime bölünmesi Tanzil'den farklı 393, kelime çözümlemesinden farklı 395 ayet. 29 yerde iki kelime
  bitişik, 373 yerde bir kelime iki parça yazılıdır.
- Kelime çözümlemesi ile quran.com kelimeleri 6.236 ayette aynı sayıda ve sırada. Tanzil 4 ayette farklı
  böler: 2:181, 8:6, 13:37, 37:130.
- Elif dışında harf farkı 40 ayette (ön ölçüm 42 idi); 16 ayette okunuş farkı tek tek açıklandı.
  Gerekçeler: `scripts/lib/explained.mjs`. Kural ile açıklananlar: `scripts/lib/compare.mjs` `RULES`.
- 20.000 rastgele hareke bozma denemesinde, med ve baş elif harekesi dışındaki her bozma yakalandı.

## İşaretlerin görünümü (Scheherazade New)
Metindeki bütün işaretlerin karşılığı var; kutu çıkan işaret yok. Hamdullah yazı tipiyle yan yana
bakıldığında biçimi farklı olanlar:
- **Med ve kasr halkası** (U+08D2, U+08D1): Diyanet'in yazı tipi harfin altına küçük "med" ve "kasr"
  yazısı, bizimki dolu ve boş halka çizer.
- **12:11 ve 41:44** (U+06EB, U+06EC): Diyanet'inki harfin altında, bizimki üstünde gösterir.
- **ق ve قف durakları** (U+08D7: 101 yer, U+08DE: 85 yer): Diyanet'in yazı tipinde bu iki işaretin
  çizimi **boştur**, yani o yazı tipiyle dizilen sayfada görünmez; uygulamada görünür. Örnek: 29:1
  (basılı s. 395), 74:15 (s. 574). Basılı mushafla karşılaştırılmalı.

Amiri Quran denendi: yedi işareti (halkalar, ع ص ق قف durakları, küçük nûn) çizemediği için elendi.
