# Okuma müfredatı

Ne öğretilecek, hangi sırayla, hangi kaynağa dayanarak. Veri: `src/data/mufredat.json` (uygulama 1. basamağını kullanır).
Örnekler adresledir (`sure:ayet:kelime`). ⚑: hocaya sorulacak yeri olan ders. Tabloları
`node scripts/build-mufredat.mjs` yazar; elle değiştirilmez.

## Kaynaklar
Hepsi kurumların kendi sitesinden 28.12.2026'da indirildi; sayfalar **basılı** sayfa numarasıdır. Arapça içeren yerler
sayfanın görüntüsünden okundu. Kitap ve sayfa görüntüsü depoya konmaz.

| Kısa ad | Kitap | Adres | SHA-256 (ilk 12) |
|---|---|---|---|
| MEB Hazırlık | Kur'an-ı Kerim Hazırlık Sınıfı Ders Kitabı | `tymm.meb.gov.tr/assets/pdf/kuran-i-kerim-hazirlik-sinifi-ders-kitabi_20261003_084911_689.pdf` | a6e1806d8b41 |
| MEB Elif Ba | Elif Ba – Kur'an Okumaya Giriş, 2020 | `dogm.meb.gov.tr/Hafizlik/OzgunYayinlar/ElifBa_2020.pdf` | 717254315176 |
| MEB 5 | Kur'an-ı Kerim 5. Sınıf Ders Kitabı | `tymm.meb.gov.tr/assets/pdf/kuran-i-kerim-5sinif-ders-kitabi_20261003_191114_704.pdf` | 27c0345324c9 |
| Tecvidli | Diyanet, Tecvidli Elifbâ – Kur'an Öğreniyorum, 2025 (PDF sayfası = basılı + 1) | `egitimhizmetleri.diyanet.gov.tr/Documents/TECVİDLİ ELİF-BA.pdf` | e964f426d29a |
| Öğreniyorum | Diyanet, Elifbâ – Kur'an Öğreniyorum, 4. baskı 2025 | `egitimhizmetleri.diyanet.gov.tr/Documents/ElifBa Kur'an Öğreniyorum.pdf` | d6fdbdf3e58d |
| 4-6 Yaş | Diyanet, Etkinliklerle Elif-Bâ, 2020 (PDF sayfası = basılı + 1) | `egitimhizmetleri.diyanet.gov.tr/Documents/Elif-Ba-Baskı-2.pdf` | 4cef5c95fcc4 |
| Program | Diyanet, Kur'an-ı Kerim Öğretim Programı (Uzaktan Eğitim), 2021 | `docs/OGRENME-YONTEMI.md`'deki bağlantı | 5a391d47357a |

Diyanet'in 2025 kitaplarını Mushafları İnceleme ve Kıraat Kurulu incelemiştir (künye sayfaları).

## Sıra neden böyle

| | Sıra |
|---|---|
| MEB Hazırlık (s. 31-70) | harfler, yazılış, hareke, cezim, şedde, tenvin, uzatma harfleri, vav/ye elifi, âsar-çeker, elif lâm, zamir, med-kasr, okunmayan elif, mukattaa, med çeşitleri |
| Diyanet Program (s. 6-8) | harfler, hareke, cezim, uzatma harfleri, şedde, tenvin, zamir, elif lâm, Allah lafzı, mukattaa, med çeşitleri |
| Diyanet Tecvidli (s. 5) | harfler, yazılış, hareke, cezim, şedde, uzatma harfleri, âsar-med-kasr, tenvin, zamir, Allah lafzı, ra, elif lâm, tenvinden geçiş, mukattaa, vakf, tecvid |
| **Bu müfredat** | harf gruplarıyla birlikte hareke, cezim, ra, yuvarlak te, hemze, uzatma harfleri, şedde, tenvin, âsar, vav/ye elifi, med işareti, okunmayan elif, elif lâm, Allah lafzı, zamir, med-kasr, tenvinden geçiş, vakf, duraklar, mukattaa |

- Üç kaynak da cezimle başlar. Sonrası için yetişkin programının sırası (uzatma, şedde, tenvin) seçildi.
- **Hareke ilk gruptan başlar.** Diyanet'in 4-6 Yaş kitabı da harekeyi ilk harf grubundan hemen sonra verir (s. 5).
- Lâm-elif uzatan eliften sonradır: öncesinde okunabilen yalnızca on bir farklı kelime var, 20 örneğe yetmez.
- Okunmayan elif, elif lâmdan öncedir: takılı kelimelerin çoğu okunmayan elifle başlar.
- Mukattaa en sondadır: çoğu durak işareti taşır, üzerinde durulur ve med ölçüsü kâriden alınır.
- Tecvid adları (ihfâ, idğam…) derste yoktur; yerler `docs/ILK-11-SURE-TECVID.md`'dedir, öğretimi 10. oturumdadır.

### Harf sırası
MEB ve Diyanet harfleri alfabe, yani şekil sırasıyla verir. Başlangıç önerisi üç ölçüyle sınandı: o gruba kadar
yazılabilen kelime oranı, MEB'in "farkı fark edin" kümelerinden (Elif Ba s. 14: ا ع · ح خ ه · ز ذ ظ · س ث ص · د ت ط) aynı
gruba düşen ikili ve aynı şekilli harflerden (Hazırlık s. 37) aynı gruba düşen ikili.
Hemze elif, yuvarlak te te sayıldı.

| Sıra | Yazılabilen kelime, % (1-7. grup) | Aynı gruptaki ses ikilisi | Aynı gruptaki şekil ikilisi |
|---|---|---|---|
| Alfabe (dörderli) | 0 · 0 · 2 · 3 · 5 · 24 · 100 | 2 | 10 |
| Başlangıç önerisi | 11 · 26 · 45 · 68 · 85 · 94 · 100 | 1 | 8 |
| **Seçilen** | 11 · 26 · 42 · 68 · 82 · 93 · 100 | 0 | 2 |

Seçilen: **ا ل م ن | ه ي و ر | ب ف ع د | ت ك ق س | ح ذ ش ط | ج خ ص ز | ض ث غ ظ**. Karışan harfler ayrı günlere düşer;
ikinci harf gelince birincisi seçeneklerde karşısına çıkar (`mixes`). Yayımlanmış 1. grup değişmedi. Kalan iki ikiliden
ا-ل zaten 1. gruptadır, ج-خ noktanın yeriyle ayrılır.

### Harfler
Çıkış yerleri MEB Hazırlık s. 34; kalın, peltek ve boğaz harfleri MEB Hazırlık s. 35 ile Tecvidli s. 7.
Harf adları Latin harfiyle yazılmadı: açılabilen MEB/Diyanet kaynaklarında liste yok. Adı hoca söyler.

<!-- harfler -->
| Grup | Harf | Çıkış yeri | Özellik |
|---|---|---|---|
| 1 | ا | boğazın göğse bitişen kısmı | boğaz |
| 1 | ل | dilin iki kenarı ve ucu, üst damak | — |
| 1 | م | dudaklar normal kapanır | — |
| 1 | ن | dil ucu, iki üst ön dişin eti | — |
| 2 | ه | boğazın göğse bitiştiği yer | boğaz |
| 2 | ی | dilin ortası, üst damağın ortası | — |
| 2 | و | dudaklar öne büzülür, ortada küçük bir boşluk kalır | — |
| 2 | ر | dil ucu, üst ön dişlerin üstündeki damak | — |
| 3 | ب | dudaklar kuvvetle kapanır | — |
| 3 | ف | üst ön dişlerin uçları, alt dudağın içi | — |
| 3 | ع | boğazın ortası, hafifçe sıkılır | boğaz |
| 3 | د | dil ucu, üst ön dişlerin dipleri | — |
| 4 | ت | dil ucu, üst ön dişlerin dipleri | — |
| 4 | ك | dil kökü ve küçük dilin önü | — |
| 4 | ق | dil kökü ve karşısındaki üst damak | kalın |
| 4 | س | dil ucu, alt ön dişlerin iç yüzeyi | — |
| 5 | ح | boğazın ortası, içeriden hafifçe sıkılır | boğaz |
| 5 | ذ | dil ucu, ön dişlerin uçları; dil dişlerin arasından hafif görünür | peltek |
| 5 | ش | dilin ortası, üst damağın ortası | — |
| 5 | ط | dil ucu, üst ön dişlerin dipleri | kalın |
| 6 | ج | dil ortası, üst damağın ortasına kuvvetle basıp çekilir | — |
| 6 | خ | boğazın ağza yakın kısmı; dil kökü yükselir, hırıltılı | kalın, boğaz |
| 6 | ص | dil ucu, alt ön dişlerin iç yüzeyi | kalın |
| 6 | ز | dil ucu, alt ön dişlerin iç yüzeyi | — |
| 7 | ض | dil kenarı, üst azı dişler | kalın |
| 7 | ث | dil ucu, ön dişlerin uçları; dil dişlerin arasından hafif görünür | peltek |
| 7 | غ | boğazın ağza en yakın kısmı | kalın, boğaz |
| 7 | ظ | dil ucu, üst ön dişlerin uçları | kalın, peltek |
<!-- /harfler -->

## Dersler
1. basamakta her grup beş-altı parçadır: harfler, üstün, esre, ötre, okuma. Her kural dersi bir önceki kural
öğrenilince açılır ("son 10 yeni kelimenin 9'u").

<!-- dersler -->
| No | Bas. | Ders | Yeni bilgi | Ölçme sorusu | Kelimeler | Kaynak, sayfa |
|---|---|---|---|---|---|---|
| 1 | 1 | **1. harf grubu: ا ل م ن** | İlk dört harf ve üç hareke. Üstün: Harfin üstündeki eğik çizgidir. İnce harfe "e", kalın harfe "a" sesi verir. Esre: Harfin altındaki eğik çizgidir. İnce harfe "i" sesi verir; kalın harfte "ı-i" arası bir ses duyulur. Ötre: Harfin üstündeki, küçük vava benzeyen işarettir. İnce harfe "u-ü" arası, kalın harfe "u" sesi verir. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (114:6:1, 36:3:2, 80:5:2, 26:215:3, 20:125:3, 79:27:4, 4:66:5, 6:57:14) | MEB Hazırlık 31, 34, 43, 44, 45; Tecvidli 9, 10, 11, 12; MEB Elif Ba 17, 18, 19 |
| 2 | 1 | **2. harf grubu: ه ی و ر** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. Ra üstün ve ötreyle kalın, esreyle ince okunur. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (108:3:3, 79:13:2, 96:12:2, 109:6:3, 6:77:2, 80:42:2, 21:30:2, 2:8:1) | MEB Hazırlık 31, 34, 35; Tecvidli 9, 29 |
| 3 | 1 | **3. harf grubu: ب ف ع د** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (84:22:1, 105:1:4, 5:9:1, 2:166:11, 101:7:1, 23:112:6, 7:175:3, 2:173:13) | MEB Hazırlık 31, 34; Tecvidli 9 |
| 4 | 1 | **4. harf grubu: ت ك ق س** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (105:1:2, 79:18:3, 6:64:1, 20:98:9, 2:180:1, 80:17:1, 80:1:1, 2:94:4) | MEB Hazırlık 31, 34; Tecvidli 9 |
| 5 | 1 | **5. harf grubu: ح ذ ش ط** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (11:119:3, 91:12:1, 3:18:1, 4:13:5, 29:4:2, 78:38:10, 12:4:9, 25:52:2) | MEB Hazırlık 31, 34; Tecvidli 9 |
| 6 | 1 | **6. harf grubu: ج خ ص ز** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (4:5:6, 87:2:2, 87:19:1, 17:15:12, 4:52:9, 7:154:6, 3:95:2, 26:193:1) | MEB Hazırlık 31, 34; Tecvidli 9 |
| 7 | 1 | **7. harf grubu: ض ث غ ظ** | Dört yeni harf; başta, ortada, sonda yazılışları ve üç harekeyle okunuşları. | Harfi ve heceyi dinle, doğru yazılışı seç. Sonra kelimeyi hecele ve oku. | 8 okuma (6:8:9, 11:24:1, 12:22:2, 18:87:4, 10:47:7, 2:17:2, 4:93:9, 30:41:1) | MEB Hazırlık 31, 34; Tecvidli 9 |
| 8 | 2 | **Cezim** | Harfin üstündeki küçük yuvarlak işarettir. Cezimli harfin kendi harekesi yoktur: önceki harfe bağlanarak okunur, sonuna sesli harf eklenmez. | Kelimeyi oku: cezimli harfi önceki harfe bağladın mı, arkasına ses ekledin mi? | 40 örnek (106:4:6, 109:1:1, 109:6:1, 2:6:7…) + 6 okuma | MEB Hazırlık 46; Tecvidli 13 |
| 9 | 2 | **Ra harfinin kalın ve ince okunuşu** | Ra üstün ve ötreyle kalın, esreyle ince okunur. Ra cezimliyse önceki harfe bakılır: üstün ya da ötreyse kalın, esreyse ince okunur. Birkaç kelimede iki okuyuş da olur. | Bu kelimedeki ra kalın mı, ince mi? Neden? | 40 örnek (4:156:4, 6:14:15, 2:121:11, 105:3:1…) + 6 okuma | Tecvidli 29; MEB Hazırlık 35 |
| 10 | 2 | **Yuvarlak te** | Kelime sonunda te harfi yuvarlak da yazılır; buna yuvarlak te ya da kapalı ta denir. Kelimede durulursa he gibi ve cezimli okunur. | Kelimenin sonundaki harf hangisi? Kelimeyi geçerek oku. | 32 örnek (106:2:2, 2:211:11, 3:107:6, 11:119:8…) + 6 okuma | MEB Hazırlık 49; Tecvidli 31 |
| 11 | 2 | **Hemzenin yazılışları** ⚑ | Harekeli elife hemze denir. Yerine göre uzun (elif gibi) ya da kısa yazılır. Kısa hemze vavın, noktasız bir dişin ya da iki harf arasındaki çizginin üstünde de yazılır. Elif cezimliyse uzatmaz: her cezimli harf gibi önceki harfe bağlanır. | Hemzeyi bul ve kelimeyi oku. | 40 örnek (3:91:11, 10:40:3, 6:63:11, 6:90:9…) + 6 okuma | MEB 5 125; MEB Hazırlık 65, 90, 92; Tecvidli 9, 13, 23 |
| 12 | 2 | **Uzatan elif** | Harekesiz ve cezimsiz elif, kendinden önceki üstünlü harfi bir elif miktarı uzatır. Bu, bir parmağı kaldırma süresi kadardır. İnce harf "e-a" arası, kalın harf "a" sesiyle uzar. | Hangi harf uzuyor? Kelimeyi uzatarak oku. | 40 örnek (109:2:3, 110:3:6, 110:1:1, 83:13:5…) + 6 okuma | MEB Hazırlık 51, 52; Tecvidli 19 |
| 13 | 2 | **Lâm-elif** | Lâm ile elif yan yana gelince birleşik yazılır. Bu ayrı bir harf değildir, iki harfin birleşmesidir. | Bu şekilde hangi iki harf var? Kelimeyi oku. | 40 örnek (107:3:1, 88:17:1, 83:4:1, 107:5:4…) + 6 okuma | MEB Elif Ba 10; Tecvidli 6 |
| 14 | 2 | **Uzatan vav** | Harekesiz vav, kendinden önceki ötreli harfi bir elif miktarı uzatır. İnce harf "u-ü" arası, kalın harf "u" sesiyle uzar. | Hangi harf uzuyor? Kelimeyi uzatarak oku. | 40 örnek (2:23:16, 113:1:2, 82:12:1, 89:24:1…) + 6 okuma | MEB Hazırlık 51, 53; Tecvidli 19 |
| 15 | 2 | **Uzatan ye ve çeker** | Harekesiz ye, kendinden önceki esreli harfi bir elif miktarı uzatır. Uzatan yeden önce genellikle esre yerine çeker yazılır. Çeker, harfin altındaki dik çizgidir; o da harfi bir elif miktarı uzatır. | Çekeri bul. Hangi harf uzuyor? Kelimeyi oku. | 40 örnek (105:2:4, 78:24:3, 110:2:5, 85:11:8…) + 6 okuma | MEB Hazırlık 54, 56; MEB 5 90 |
| 16 | 2 | **Şedde** | Şeddeli harf iki kez okunur: ilki cezimli gibi önceki harfe bağlanır, ikincisi kendi harekesiyle okunur. Önceki harfin harekesi uzatılmaz. | Şeddeli harfi iki kez duyurarak oku. | 40 örnek (108:3:1, 1:2:3, 78:5:1, 110:3:3…) + 6 okuma | MEB Hazırlık 47; Tecvidli 16 |
| 17 | 2 | **Tenvin: iki üstün** | Tenvin, harekenin sonuna "n" sesi ekler; bu ses yazıda harf olarak görünmez. İki üstün ince harfe "en", kalın harfe "an" sesi verir. Yuvarlak te ve hemze dışında elif desteğiyle yazılır. | Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku. | 40 örnek (105:3:3, 7:64:13, 18:20:12, 4:93:15…) + 6 okuma | MEB Hazırlık 48, 49; Tecvidli 24 |
| 18 | 2 | **Tenvin: iki esre** | Esreli okuyuşun sonuna "n" sesi ekler. İnce harfe "in" sesi verir; kalın harfte "ın-in" arası bir ses duyulur. | Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku. | 40 örnek (78:29:2, 80:40:2, 21:106:5, 32:13:5…) + 6 okuma | MEB Hazırlık 48, 50; Tecvidli 24 |
| 19 | 2 | **Tenvin: iki ötre** | Ötreli okuyuşun sonuna "n" sesi ekler. İnce harfe "un-ün" arası, kalın harfe "un" sesi verir. | Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku. | 40 örnek (2:225:13, 4:26:13, 12:39:5, 2:7:11…) + 6 okuma | MEB Hazırlık 48, 51; Tecvidli 24 |
| 20 | 2 | **Âsar** | Harfin üstündeki küçük dik çizgidir. Harfi bir elif miktarı uzatır; arkasında uzatma harfi olması gerekmez. | Âsarı bul. Hangi harf uzuyor? Kelimeyi oku. | 40 örnek (78:39:1, 87:18:2, 2:73:4, 32:13:7…) + 6 okuma | MEB Hazırlık 56; Tecvidli 23 |
| 21 | 2 | **Vav ve ye şeklinde yazılan elif** | Uzatan elif bazı kelimelerde vav ya da noktasız ye şeklinde yazılır. Yazı vav ya da yedir, okunuş elif gibi uzatmadır. | Burada vav ya da ye kendi sesiyle mi okunuyor, uzatıyor mu? Kelimeyi oku. | 40 örnek (107:3:3, 9:103:11, 78:39:7, 53:20:1…) + 6 okuma | MEB Hazırlık 55; MEB Elif Ba 29 |
| 22 | 2 | **Med işareti** ⚑ | Harfin üstündeki yatay işarettir. Bu harf genellikle bir eliften daha uzun okunur. Uzunluğu med çeşidine ve okuma hızına göre değişir; ölçüyü kâriden dinleyerek al. | İşareti bul. Kelimeyi, kârinin uzattığı kadar uzatarak oku. | 40 örnek (109:3:4, 109:2:1, 110:1:2, 108:1:1…) + 6 okuma | Tecvidli 23; Öğreniyorum 18; MEB Hazırlık 68 |
| 23 | 3 | **Okunmayan elif: başta** | Harekesiz elif bazı yerlerde yazılır ama okunmaz. Elif lâm takısının elifi, önüne bir harf gelince okunmaz. Örneklerdeki kelimelerin başında da böyledir: ses doğrudan sonraki harfe bağlanır. | Hangi elif okunmuyor? Kelimeyi, önündeki sesle bağlayarak oku. | 40 örnek (90:19:1, 107:1:2, 19:16:1, 96:1:2…) + 6 okuma | MEB Hazırlık 60, 61 |
| 24 | 3 | **Elif lâm takısı: lâm okunur** | Kelimenin başındaki elif lâm takısından sonra kamerî harflerden biri gelirse lâm cezimli okunur. Kamerî harfler on dörttür. | Takının lâmı okunuyor mu? Nereden anladın? | 40 örnek (78:37:3, 1:2:1, 103:3:7, 85:2:1…) + 6 okuma | MEB Hazırlık 59; MEB Elif Ba 31; Tecvidli 38 |
| 25 | 3 | **Elif lâm takısı: lâm okunmaz** ⚑ | Takıdan sonra şemsî harflerden biri gelirse lâm yazılır ama okunmaz; sonraki harf şeddeli okunur. | Takının lâmı okunuyor mu? Nereden anladın? | 40 örnek + 14 karışık (91:3:1, 110:2:2, 1:3:1, 90:17:7…) + 6 okuma | MEB Hazırlık 59; MEB Elif Ba 31; Tecvidli 37 |
| 26 | 3 | **Allah lafzı** | Allah lafzındaki şeddeli lâm, önceki harf üstünlü ya da ötreliyse kalın, esreliyse ince okunur. | Lâm burada kalın mı, ince mi? Neden? | 40 örnek (1:2:2, 112:2:1, 85:8:7, 12:73:2…) + 4 okuma | Tecvidli 28; MEB Hazırlık 35 |
| 27 | 3 | **Zamir** | Kelimenin sonuna eklenen he harfidir. Önceki harf harekeliyse bir elif miktarı uzatılır; önceki harf cezimli ya da uzatma harfiyse uzatılmaz. He kelimenin kendi harfiyse zamir değildir. | Zamir uzatılır mı? Önceki harfe bakarak söyle. | 40 örnek (112:4:3, 110:3:5, 78:15:2, 111:2:3…) + 6 okuma | MEB Hazırlık 59; Tecvidli 27 |
| 28 | 3 | **Okunmayan elif: sonda** | Bazı kelimelerin sonunda, vavdan sonra bir elif yazılır. Bu elifin okunuşa etkisi yoktur. | Sondaki elif okunuyor mu? Kelimeyi oku. | 40 örnek (78:27:2, 83:29:7, 79:12:1, 84:22:3…) + 6 okuma | MEB Hazırlık 60, 61; MEB Elif Ba 33 |
| 29 | 3 | **Med ve kasr kelimeleri** | Bazı kelimelerde harfin altında küçük "med" ya da "kasr" yazısı bulunur. Med, o harfin uzatılacağını; kasr, uzatılmayacağını gösterir. Uygulamada med içi dolu, kasr içi boş halkayla görünür. | Altında işaret olan harf uzar mı, uzamaz mı? | 40 örnek (3:23:5, 109:4:2, 84:7:3, 80:42:1…) + 6 okuma | MEB Hazırlık 60; Tecvidli 23 |
| 30 | 3 | **Tenvinden sonra geçiş** | Tenvinli kelimeden sonra cezimli ya da şeddeli harf gelirse tenvin tek harekeye iner, araya esreli bir nun eklenerek geçilir. Bu nun satırın altında küçük yazılır. | Küçük nunu bul ve iki kelimeyi bağlayarak oku. | 15 örnek (15:61:4, 7:8:2, 19:61:2, 7:177:2…) + 4 okuma | Tecvidli 30 |
| 31 | 3 | **Kelimede durmak** ⚑ | Durulan kelimenin son harekesi, iki esresi ya da iki ötresi cezme döner. İki üstün tek üstüne döner. Yuvarlak te, cezimli he olur. Son harf harekeli vav ya da ye ise harekesi okunmadan durulur. Kelime uzatma harfiyle bitiyorsa yazıldığı gibi durulur. | Bu kelimede dur: son harf nasıl okunur? | 40 örnek (2:23:20, 4:82:13, 112:4:5, 69:14:6…) + 6 okuma | Tecvidli 31 |
| 32 | 3 | **Durak işaretleri: durmanın öne çıktığı yerler** ⚑ | Mim: mutlaka durulur, geçilirse anlam bozulabilir. Tı, cim ve kıf: durmak da geçmek de caizdir, durmak daha iyidir. Ayn: geçmek caizdir, durmak daha iyidir. | İşareti oku: durmak mı daha iyi, geçmek mi? | 40 örnek (16:41:15, 85:9:5, 16:115:12, 20:21:4…) + 6 okuma | Tecvidli 40 |
| 33 | 3 | **Durak işaretleri: geçmenin öne çıktığı yerler** ⚑ | Ze, sad ve kaf: durmak caizdir, geçmek daha iyidir. Lâm-elif: ayet sonu dışında durulmaz; nefes yetmeyip durulursa önceki uygun kelimeden yeniden başlanır. | İşareti oku: durmak mı daha iyi, geçmek mi? | 40 örnek + 14 karışık (38:4:5, 2:223:3, 21:3:6, 1:7:4…) + 6 okuma | Tecvidli 40 |
| 34 | 3 | **Durak işaretleri: karşılıklı üç nokta** | Üç nokta art arda iki yerde bulunur. Birinde durulur, öbüründe durulmaz. | İlk üç noktada durduysan ikincide ne yaparsın? | 15 örnek (84:15:1, 97:5:1, 2:2:5, 2:2:4…) + 4 okuma | Tecvidli 40 |
| 35 | 3 | **Hurûf-ı mukattaa** | Yirmi dokuz surenin başında, kelime oluşturmayan harfler bulunur. Harekesiz yazılır ve harflerin adlarıyla tek tek okunur. | Harfleri adlarıyla, kârinin uzattığı gibi oku. | 12 örnek (40:1:1, 10:1:1, 29:1:1, 26:1:1…) + 4 okuma | MEB Hazırlık 61, 62; Tecvidli 30 |
<!-- /dersler -->

### Örnek sayıları
Kural başına hedef 40 örnektir (06'da 20). Hedefe ulaşılamayan kurallarda Kur'an'da bu derse uyan, adı geçen ölçütleri (yalnızca
öğretilenle okunma, en çok 60 saniyelik ayet, en az 3 kâride zaman, güvenilir kesim) sağlayan başka farklı kelime yoktur:

| Kural | Örnek | Neden |
|---|---|---|
| Yuvarlak te (10) | 32 | Ders erkendir; az işaretle okunan başka kelime kalmadı |
| Tenvinden sonra geçiş (30) | 15 | Metinde küçük nun 34 yerde; kalanı başka bilgi ister ya da uzun ayettedir |
| Karşılıklı üç nokta (34) | 15 | Kalanlar ayet sonunda ya da 60 saniyeden uzun ayettedir |
| Hurûf-ı mukattaa (35) | 12 | Birbirinden farklı 14 yazılış var; 2'si okumada |

Ders 25 ve 33'e, yanıt okumadan bilinmesin diye önceki dersin 14'er yeni kelimesi karıştırıldı (`docs/OGRENME-MOTORU.md` → Kural dersleri).

### İstenen konular hangi derste
| Konu | Ders |
|---|---|
| 28 harf, üstün, esre, ötre | 1-7 |
| Cezim · şedde · tenvin | 8 · 16 · 17, 18, 19 |
| Uzatma harfleri · çeker · med işareti | 12, 14, 15 · 15 · 22 |
| Lâm-elif · hemze · yuvarlak te · noktasız ye | 13 · 11 · 10 · 21 (sondaki noktasız yazılış ayrıca 2) |
| Elif lâm · zamir · hurûf-ı mukattaa | 24, 25 · 27 · 35 |

Vakf dersinde, harekeli vav ya da ye ile biten kelimenin örneği yoktur: böyle yalnızca iki ayet sonu var ve ikisi de durak
işareti taşıyor (20:88:12, 75:26:4).

## Nadir işaretler sayfası
Ders değildir; metinde karşılaşınca açılacak tek sayfadır. En çok on yer yazıldı.

<!-- nadir -->
| İşaret | Açıklama | Yer | Kaynak, sayfa |
|---|---|---|---|
| Sekte (U+06DC) | Nefes almadan sesi kesmektir. | 18:1:11, 36:52:6, 75:27:2, 83:14:2 | Tecvidli 39 |
| Sad yerine sin (U+06E3) | Kelimedeki sad harfinin sin olarak okunacağını gösterir. | 2:245:14, 7:69:22 | Tecvidli 39 |
| İmale (U+06EA) | Ra harfinin üstünü esreye yaklaştırılarak okunur. | 11:41:6 | Tecvidli 39 |
| İşmam (U+06EB) | Nun okunurken dudaklar öne doğru büzülür. | 12:11:6 | Tecvidli 39 |
| Teshil (U+06EC) | İkinci hemze yumuşatılarak okunur. | 41:44:9 | Tecvidli 39 |
| Küçük mim (U+06ED) ⚑ | Burada cezimli be, sonraki mime katılarak okunur (idğam mütecaniseyn). | 11:42:14 | Tecvidli 37 |
| Elif üstünde hemze (U+0623) ⚑ | Elifin üstüne ayrıca yazılan kısa hemzedir; hemze olarak okunur. | 5:29:4, 10:88:7, 12:43:17, 15:26:7, 15:28:11, 15:33:10, 16:5:8, 28:76:15 | MEB 5 125 |
| Sonda noktalı ye (U+064A) ⚑ | Ye harfinin sonda iki noktasıyla yazılmış biçimidir. | 2:26:4, 2:73:5, 2:258:18, 2:258:22, 2:259:12, 2:260:7, 3:49:27, 3:156:31, 7:127:17, 7:158:18 | MEB Elif Ba 9 |
<!-- /nadir -->

## Bütün işaretlerin yeri
Taslak metindeki 69 farklı karakterin tamamı aşağıdadır.

<!-- isaretler -->
| Bağlandığı yer | İşaretler |
|---|---|
| teknik | U+0020 U+200C |
| ders-durak-dur | U+0615 U+06D8 U+06DA U+08D6 U+08DE |
| ders-durak-gec | U+0617 U+06D9 U+08D5 U+08D7 |
| ders-hemze | U+0621 U+0624 U+0626 U+0640 U+0654 |
| nadir-hemze | U+0623 |
| kendi harf dersi | U+0627 U+0628 U+062A U+062B U+062C U+062D U+062E U+062F U+0630 U+0631 U+0632 U+0633 U+0634 U+0635 U+0636 U+0637 U+0638 U+0639 U+063A U+0641 U+0642 U+0643 U+0644 U+0645 U+0646 U+0647 U+0648 U+06CC |
| ders-yuvarlak-te | U+0629 |
| ders-vav-ya-elif | U+0649 |
| nadir-ye | U+064A |
| ders-iki-ustun | U+064B |
| ders-iki-otre | U+064C |
| ders-iki-esre | U+064D |
| ders-harf-1 | U+064E U+064F U+0650 |
| ders-sedde | U+0651 |
| ders-cezm | U+0652 |
| ders-med-isareti | U+0653 |
| ders-med-ya | U+0656 |
| ders-asar | U+0670 |
| ders-durak-uc-nokta | U+06DB |
| nadir-sekte | U+06DC |
| nadir-sin | U+06E3 |
| nadir-imale | U+06EA |
| nadir-ismam | U+06EB |
| nadir-teshil | U+06EC |
| nadir-mim | U+06ED |
| ders-med-kasr | U+08D1 U+08D2 |
| ders-tenvin-gecis | U+08D9 |
<!-- /isaretler -->

## Kaynakların ayrıldığı yerler
Karar verilmedi, hocaya sorulacak. Ders metni iki kaynağın ortak bölümünü söyler.

| Konu | Kaynaklar |
|---|---|
| Şemsî harfler | MEB Hazırlık s. 59 on iki harf sayar (ث ve ن yok). MEB Elif Ba s. 31 ve Tecvidli s. 37 on dört sayar. Hazırlık'ın kendi cümlesi de (on dört kamerî harfin dışındakiler) on dördü gerektirir. |
| Med işaretinin ölçüsü | Tecvidli s. 23: 2 veya 4 elif. Öğreniyorum s. 18: 4 elif. MEB Hazırlık s. 66-68: 4 elif; hızlı okuyuşta muttasılda 2'ye, munfasılda 1'e inilebilir. |
| Kalın harfte esre ve iki esre | MEB Hazırlık s. 43: "ı" ile başlayıp "i" ile biten ses; s. 48: "ın-in" arası. MEB Elif Ba s. 18: "ı-i" arası. İki kitabın sad örneği ise "sı" (s. 44; s. 18). 4-6 Yaş s. 20: "i-ı" arası, s. 147: "ın". |

## Hocaya sorulacaklar
Kaynakta anlatımı bulunmayan ya da tek kaynağa dayanan yerler. Hepsi kontrol listesindedir ya da aşağıda bekler.

1. Yukarıdaki üç konu.
2. Hemzenin vav, diş ve çizgi üstünde yazılması ile cezimli elif: kaynaklar yazılışı gösterir (Tecvidli s. 9, 23; MEB
   Hazırlık s. 90 ve 92'deki Bakara sayfaları), kuralını cümleyle anlatmaz.
3. Durak işaretlerinin anlamı tek kaynaktandır (Tecvidli s. 40).
4. Esreli lâmdan sonra elifsiz yazılan takı (ör. 107:4:2): kaynak anlatmaz; örneklere alınmadı.
5. Çekerle biten kelimede durmak: Tecvidli s. 31 yalnızca üstün, esre, ötre ve tenvini sayar; örneklere alınmadı.
6. 11:42'deki küçük mim: kaynak o yeri idğam örneği olarak verir (Tecvidli s. 37), işaretin kendisini anlatmaz.
7. 104:2'nin başındaki küçük nun: önceki ayete bağlanınca okunur; kaynak ayet başını ayrıca anlatmaz.
8. İki üstünle biten noktasız ye (ör. 2:2:6), elif desteğiyle yazılan çizgi üstündeki hemze (ör. 18:71:14) ve takının lâmıyla birleşen tek şeddeli lâm (ör. 81:17:1): kaynak
   anlatmaz; örneklere alınmadı.
9. Aynı kelimede iki durak işareti (ör. 105:4:4; üç noktanın yanındakiler dışında) ve ayet sonundaki lâm-elif durağı: kaynak ayet içini ve tek işareti
   anlatır; örneklere alınmadı.

10. Ayn durak işareti metinde 445 kelimede var, hepsi ayet sonunda ya da başka bir işaretle birlikte; bu yüzden örneği yok. Ayet
   sonundaki ayn da ders metnindeki gibi mi anlaşılmalı?
11. Şeddeli harfte (ör. 111:1:5), âsarda ve zaten cezimli harfte (ör. 108:2:3) durmak: Tecvidli s. 31 saymaz; uygulama susar.
12. İki üstünle biten kelimede durunca tek üstün uzar mı? Kaynak "tek üstüne döner" der, uzunluğu söylemez.
13. 109:4:5: cezimli dal sonraki te'ye katıldığı için kalkale listesine alınmadı; kaynağın kalkale tanımı bu istisnayı yazmaz.

## Sesler
- **Kelime:** müfredattaki her kelimenin en az 3 kâride kelime zamanı var; kelimeler kâri kaydından kesilir, ayetleri en çok
  60 saniyedir. Her harf için en az 5 kelime kaydı şartı sağlandı (en azı 18, ث).
- **Harf adı ve hece:** kâri kaydında yoktur. 112 sesin **tamamı eksik**; liste: `docs/hoca/okuma-listesi.pdf`. Hocanın
  eldeki kayıtları bu oturuma ulaşmadı, incelenmedi.
- Kelime, ayet içinde okunduğu için komşusuna göre değişebilir. Sonu değişen kelimeler (ihfâ, idğam, kısalan uzatma, ayet
  sonunda durma) ilgili kuraldan önce örnek seçilmedi.
- Cezimli ق ط ب ج د kâri kaydında hafif sıçrayarak duyulur (kalkale, Tecvidli s. 39). Öğretimi 10. oturumdadır; cezim
  dersinden başlayarak örneklerde geçer; o kelimelerde "bu sesi kâriden dinleyip aynısını yap" notu çıkar.

### Kelime kesimlerinin denetimi (1. ve 2. basamak)
`node scripts/check-word-audio.mjs --yaz`, 446 kelimenin 12 kârideki kesimlerini iki ölçütle denetler:
- **Kayma:** Aynı ayetin kârileri tınıya göre hizalanır; sınır, öbür kârilerin gösterdiği yerden 150 ms'den uzaksa
  şüphelidir. Kesimlerin ortanca kayması 20 ms, %90'ı en çok 140 ms. 1. basamakta zamanlar bilerek 250 ms kaydırılınca
  670 kesimin tamamı yakalandı.
- **Enerji:** Sınırda ses, kelimenin en yüksek düzeyinin en az 6 dB altına inmiyorsa komşu kelimenin sesi duyulabilir.

İlk çalıştırmada 5338 kesimin 2133'ü şüpheli çıktı (kayma 854, baş 791, son 877; bir kesim birden çok nedene girebilir).
2. basamakta hiç güvenilir kesimi olmayan 7 kelime, aynı kuralın başka kelimeleriyle değiştirildi (107:5:2 → 2:6:7, 2:201:13 → 11:25:2,
2:152:4 → 2:202:7, 7:52:6 → 36:79:9, 7:65:2 → 19:50:8, 2:13:6 → 10:97:4, 7:129:12 → 19:70:6). Liste `src/data/kelime-ses.json`'dadır; ders
şüpheli kesimi ve listede olmayan kelimeyi çalmaz, güvenilir kesimi olan ilk kâriye geçer. Her kelimenin en az bir güvenilir kesimi
var. Denetim makineyledir, kulakla dinlenmedi.

### 3. basamak, yeni örnekler ve 11 sure (07)
Aynı ölçütlerle 1264 aday kelime ve bölüm (15126 kesim, 6202'si şüpheli), ardından 11 surenin 230 kelimesi ve birleşme yerleri
denetlendi. Yenilikler: ayet başına bir kez hizalanır; iki kelimelik bölümde kâri arada durmuşsa (250 ms sessizlik) kesim şüphelidir;
ayetin son kelimesinde ve ardından durulan kelimede bitiş kayması sayılmaz (sessizliğin neresine konsa doğrudur); onun yerine kesimden
sonra 250 ms'den çok ses kalıyorsa sonu kesilmiş sayılır (bağımsız incelemede bulundu, 320 kesim). Gücü: 11 surede zamanlar bilerek 200 ms ileri
kaydırılınca 2745 kesimin 2668'i (%97,2), geri kaydırılınca 2703'ü (%98,5) yakalandı.
1. ve 2. basamağın yayımlanmış sonuçları yinelenmedi.

**Güvenilir kesimi olmayan**, ayetin tamamı çalan yerler: 96:1:2, 2:129:11, 16:11:5, 83:13:3, 6:51:12, 2:262:18, 2:23:12, 2:2:4-5, 42:2:1 (3. basamağın 06'dan
önceki örnekleri; sırası değişmesin diye kaldı); 11 surede 107:5:2, 109:4:4, 110:3:4, 111:5:4, 111:5:3-4.

**Kelime takibi kapalı kelime** (11 surenin 230 kelimesinden; yerleri `src/data/sure-ses.json` → `off`):

| Kâri | Kapalı |
|---|---|
| AbdulBaset AbdulSamad (Murattal) | 35 |
| AbdulBaset AbdulSamad (Mujawwad) | 107 |
| Abdur-Rahman as-Sudais | 25 |
| Abu Bakr al-Shatri | 20 |
| Hani ar-Rifai | 29 |
| Mahmoud Khalil Al-Husary (Muallim) | 24 |
| Mahmoud Khalil Al-Husary | 19 |
| Mishari Rashid al-`Afasy | 29 |
| Mohamed Siddiq al-Minshawi (Murattal) | 33 |
| Mohamed Siddiq al-Minshawi (Mujawwad) | 121 |
| Sa`ud ash-Shuraym | 16 |
| Mohamed al-Tablawi | 55 |

Varsayılan kâride (Mishari Rashid al-`Afasy): 1:6:1, 106:1:1, 106:3:3, 106:3:4, 106:4:4, 106:4:5, 108:1:1, 108:1:2, 109:2:1, 109:2:2, 109:3:2, 109:3:4, 109:3:5, 109:4:1, 109:4:2, 109:4:3, 109:4:4, 110:1:3, 110:1:4, 111:1:2, 111:1:3, 111:2:1, 111:5:4, 111:5:5, 114:1:4, 114:2:1, 114:2:2, 114:5:4, 114:5:5.

## Günlük yeni kelime sınırı
**Günde en çok 4 yeni okuma kelimesi** (`SETTINGS.newWordsPerDay`). Karar öncesi, motorun kendisiyle, bu müfredatla benzetim:

| Sınır | Hep doğru, her gün | %95 doğru, her gün | Bir günde en çok yeni |
|---|---|---|---|
| 2 | 142 gün | 153 gün | 2 |
| 3 | 112 | 133 | 3 |
| **4** | **109** | **128** | **4** |
| 6 | 109 | 124 | 6 |
| yok | 109 | 124 | 7-8 |

4, en yoğun günü yarıya indirir ve toplam süreyi en çok 4 gün uzatır; 2 ise belirgin yavaşlatır. Haftada 4 gün ve %90
doğrulukta müfredat en az 10 ay sürdü (bazı denemelerde 15 ayda bitmedi) ve birikim yeni konuyu 38-117 gün durdurdu. Bu senaryoda sınırın etkisi
gürültüden ayrılamadı (tek rastgele dizi); asıl etken ders günü sayısıdır.

## Denetim
```bash
node scripts/build-package.mjs --deneme     # taslak paket (commit edilmez)
node scripts/check-mufredat.mjs             # onaylı paket gelince: … check-mufredat.mjs <paket.json>
```
Denetlenenler: motorun biçimi ve metin kapısı; her örneğin **yalnızca o ana kadar öğretilen bilgiyle** okunması
(`scripts/lib/okuma.mjs`, ör. uzatan elif ile okunmayan elif ayrılır); Medine yazımına özgü işaret; kelime kaydı; açıkta
kalan işaret. Paketsiz denetlenebilenler `tests/unit/mufredat.test.js`'tedir.
