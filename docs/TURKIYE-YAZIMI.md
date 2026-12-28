# Türkiye yazımı: paket ve doğrulama

Uygulama bugün Medine yazımıyla gelir. Türkiye yazımı, kullanıcının bir kez yüklediği **metin
paketinden** okunur. Gerekçe: [KAYNAKLAR.md](KAYNAKLAR.md).

## Paketi üretmek (P oturumu)
```bash
node scripts/compare-diyanet.mjs <dosya.docx>            # ayet ayet, karakter karakter fark listesi
node scripts/build-package.mjs <dosya.docx>              # denetler, .cache/paket/ altına yazar
npm run build && node scripts/screenshot-package.mjs <paket.json>   # Fâtiha ve Bakara görüntüsü
node scripts/build-package.mjs <dosya.docx> --onayla     # özeti src/data/packages.json'a yazar
```
- Asıl kaynak Word'dür. Açık kopya yalnızca ayet sınırını bulmaya ve iki anlamlı kodları
  (ör. U+06DC: ط durağı ya da sekte sîni) ayırmaya yarar.
- Karşılaştırma açıklanacak her şeyi köşeli ayraçlı bir anahtarla listeler; liste boş değilse paket
  üretilmez. Her madde için gerekçe `--gerekce farklar.json` (`{"2:259": "gerekçe"}`) ile verilir.
  Gerekçe metni değiştirmez; metin yine Word'den alınır. `başlık`
  maddelerindeki fazlalık ayet metni sayılmaz ve pakete girmez; ayete aitse gerekçe yazma, dur.

  | Anahtar | Anlamı |
  |---|---|
  | `2:259` | ayetin metni açık kopyadan farklı |
  | `numara 2:5` / `numaralar` | ayetin sonunda numarası yok ya da yanlış / belgede hiç numara yok |
  | `başlık 2:1` | sure başında "sure adı + besmele" dışında bir şey var |
  | `başlıklar` | sure adları beklenenden farklı yazılmış (tamamı listelenir, tek tek bak) |
  | `belirsiz 18:1` | sekte mi ط durağı mı bilinemiyor; **gerekçeyle de geçilemez**, dur |
  | `simgeler` | yazı tipine özel, okunamayan karakter; altında durak işareti olabilir |
- Farktan sayılmayanlar: yaslama uzatması, görünmez denetimler, Hamdullah/standart kod farkı, aynı
  harfteki işaretlerin yazılış sırası. Atılan noktalama ve süsler sayılarıyla yazılır (ör. secde U+06E9).
- Word'ün gerçek düzeni henüz görülmedi; numara ya da başlık biçimi farklıysa bu maddeler çıkar.
- `--onayla`dan sonra commit ve yayın gerekir. Paket dosyasının kendisi **commit edilmez**.
- Aynı gün aynı Word'den üretilen paket birebir aynıdır. Sürüm tarihi içerdiği için başka gün
  üretilenin özeti farklıdır. Dosya adı tarih ve özet taşır: kullanıcıya onaylanan dosyanın kendisi verilir.

## Doğruluk kapısı
| Kapı | Ne yakalar |
|---|---|
| Word karşılaştırması | Kaynaktan farklı her karakter; yanlış ayet numarası, sure sınırında fazlalık, okunamayan simge |
| Tanzil ile okunuş karşılaştırması | Harf, hareke, şedde ve uzunluk hatası (iki yazım ortak ses dizisine çevrilir) |
| İç tutarlılık | Harekesiz ya da çift harekeli harf, fazla boşluk |
| Kelime sınırı | 77.429 kelimenin hepsinin karşılığı; parçaların birleşimi metnin aynısı |
| SHA-256 (uygulamada) | Onaylanandan tek bayt farklı dosya; her açılışta yeniden denetlenir |

**Tanzil'in göremediği:** baştaki elifin harekesi (275 yer), med işaretinin yokluğu, secavend, küçük nûn
ve okunuşu değiştirmeyen yazım farkları (uzatma harfi önünde üstün ↔ küçük elif, esre ↔ çeker). Bunları
yalnızca Word karşılaştırması denetler; asıl kapı odur.

## Ölçümler (açık kopya, `ccc6caa`; 2026-12-28)
- 6.236 ayet, 77.429 kelime; açıklanamayan fark 0.
- Kelime bölünmesi Tanzil'den farklı 393, kelime çözümlemesinden farklı 395 ayet. 29 yerde iki kelime
  bitişik, 373 yerde bir kelime iki parça yazılıdır.
- Kelime çözümlemesi ile quran.com kelimeleri 6.236 ayette aynı sayıda ve sırada. Tanzil 4 ayette farklı
  böler: 2:181, 8:6, 13:37, 37:130.
- Elif dışında harf farkı 40 ayette (ön ölçüm 42 idi); 16 ayette okunuş farkı tek tek açıklandı.
  Gerekçeler: `scripts/lib/explained.mjs`. Kural ile açıklananlar: `scripts/lib/compare.mjs` `RULES`.
- 20.000 rastgele hareke bozmasının 19.713'ünü Tanzil ve iç denetim yakaladı; kaçan 287'si
  yukarıdaki türlerdendir; tek tük med yerine şedde ve kesik harflerde med yerine cezim de kaçabilir (`node scripts/measure-checks.mjs`, her çalıştırmada rastgele).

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
