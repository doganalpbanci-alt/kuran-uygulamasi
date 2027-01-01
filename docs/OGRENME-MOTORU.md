# Öğrenme motoru

Dersi kuran ve ilerlemeyi saklayan bölümün içerik ve kayıt biçimi. Yöntemin gerekçesi:
`docs/OGRENME-YONTEMI.md`. Bütün sayılar tek dosyadadır: `src/lib/learn/settings.js`.

| Dosya (`src/lib/learn/`) | Görevi |
|---|---|
| `settings.js` | Süreler, eşikler, aralıklar |
| `content.js` | İçerik denetimi, metin kapısı, harfin konuma göre görünüşü |
| `schedule.js` | Tekrar zamanı (`ts-fsrs`), gün hesabı |
| `thresholds.js` | Tek ögenin kaydı ve "öğrendim" eşikleri |
| `lesson.js` | Günlük, kısa ve ölçüm dersini planlama; basamak; seçenekler |
| `progress.js` | Dersi başlatma, adım bitirme, yarım ders, özet günlük |
| `store.js` | localStorage, bozuk kayıt, hata bildirimi |
| `curriculum.js` | Müfredatın açık basamağı (`openStage`), ders başlığı, açıklama ve kaynak metni |
| `syllables.js` | Heceleme: işaretlerden hece, uzayan harf, hemze, ra; emin değilse null |
| `rules.js` | Kural dersleri: tanıtım ve soru kelimeleri, işaretin yeri, yanıtı hesaplanan sorular |
| `audio.js` | Kâri kaydındaki yer; kesimi şüpheli kâri atlanır |
| `teacher.js` | Hoca kaydını bölme (saf hesap) |
| `sounds.js`, `recording.js` | Hoca ve kendi kayıtları: IndexedDB, onaylar, mikrofon |

Motor saate bakmaz: `now` hep dışarıdan verilir. Ekran: `LearnScreen.jsx`, `LearnStep.jsx`.

## İçerik biçimi (`src/data/mufredat.json`)
Uygulama müfredatın `SETTINGS.openStage` basamağına kadarını kullanır (şimdi 2). 28.12.2026'da yayımlanan ilk
içerik `tests/data/ogren-2026-12-28.json`'da saklanır; test, hiçbir kimliğinin kaybolmadığını denetler. Müfredattaki ek
alanlar (`letters`, `lessons`, `signs`, `rare`): `docs/MUFREDAT.md`.

```json
{ "format": 1, "version": "2026-12-28", "trial": true,
  "sources": { "anahtar": { "title": "Kaynağın adı", "where": "sayfa, bölüm ya da adres" } },
  "items": [ ] }
```
Her ögede zorunlu alanlar:

| Alan | Anlamı |
|---|---|
| `id` | Kalıcı kimlik. İlerleme buna bağlıdır; **yayımlandıktan sonra değişmez, başka ögeye verilmez**. Harf ve hecede Unicode kodu (`harf-0644`, `hece-0644-064E`), kelimede adres (`kelime-114-6-1`) |
| `type` | `harf`, `hece`, `kelime` (okuma), `kural`, `anlam` |
| `stage` | Basamak, 1-4 |
| `part` | Aynı gün birlikte verilen parça. Bir parçanın ögeleri listede art arda durur. Harf, hece ve kuralda bir günde tek parça açılır; `kelime` okuma alıştırmasıdır, parça sınırı yoktur; günde en çok `newWordsPerDay` (4) yeni kelime açılır |
| `needs` | Ön koşul kimlikleri (boş olabilir). Hepsi "hazır" olmadan öge açılmaz |
| `source` | `sources` içindeki en az bir anahtar; `anlam` için en az iki |

Türe göre alanlar:

| Tür | Alan | Kural |
|---|---|---|
| `harf` | `text` | Tek harf |
| `hece` | `text` | Bir harf ve 1-3 hareke |
| `harf`, `hece` | `mixes` (isteğe bağlı) | Karıştırılan ögeler; seçeneklerde öne alınır |
| `kelime` | `ref` | `sure:ayet:kelime`, kelime **1'den** başlar |
| `anlam` | `ref`, `meaning` | Anlam düz Türkçe |
| `kural` | `title`, `body`, `examples` | En az 10 farklı adres; `body` kaynaktan alınır |
| `kural` | `marks` (isteğe bağlı) | Kuralın öğrettiği işaretlerin kodları, ör. `["0652"]` |

- **Kur'an kelimesi yazılmaz.** `title`, `body` ve `meaning` Arapça harf içeremez; örnekler adresledir.
- Liste sırası öğretim sırasıdır: ön koşulu hazır ilk ögenin parçası açılır.
- Bir ögenin ilk dersi en kısa "yeni" süresine (180 sn) sığmalıdır; test denetler.
- `tests/unit/learn-content.test.js` biçimi, kaynakları, döngüleri ve adresleri denetler.
- **Ekranı olan türler `harf`, `hece`, `kelime`, `kural`dır** (`LearnStep.jsx`; kelime ve kural `LearnWord.jsx`). `anlam`
  motorda hazır, ekranı yok; test içeriğe erken girmesini engeller.

### Metin kapısı
Kelimenin metni yalnızca onaylı paketten okunur. Öge şu hâllerde gizlenir ve ekranda sayısı söylenir:
adres pakette yok; kelime bitişik yazılmış ya da bölünmüş; kelimede ön koşulların öğretmediği **tek bir
işaret bile** var. Yani `needs` eksikse öğrenciye yanlış kelime çıkmaz, kelime hiç çıkmaz. Paket
yoksa `kelime`, `kural` ve `anlam` tamamen kapalıdır. Kuralda tek örnek uymazsa kuralın tamamı, gizli bir ögeye
bağlı ögeler de onunla birlikte gizlenir.

Gerçek paketle hangi kelimelerin gizlendiğini görmek ve ekran görüntüsü almak:
`npm run build && node scripts/screenshot-learn.mjs paket.json`

## Kural dersleri ve heceleme
**Ders:** tanıtımda açıklama, kaynak ve işareti vurgulanan ilk `ruleIntroWords` (3) örnek gösterilir; bunlar hiçbir soruda
çıkmaz. Sorular kalan örneklerdendir. Öğrenci önce kendi okur ya da soruyu yanıtlar; heceler, kâri sesi ve kuralın metni ancak
ondan sonra açılır, ses kendiliğinden çalmaz. Kural metni yalnızca müfredattan gelir; `hoca` işaretli derste "hoca kontrolü bekliyor" yazar.

**Örnekler biterse** (kural öğrenilmeden 17 kelime geçtiyse) sorular baştan alınır, tanıtımdakiler yine çıkmaz; yoksa öğrenci o
kuralda kilitlenirdi. Haftalık ölçüme kural yalnızca hiç sorulmamış en az 5 kelimesi varsa girer.

**Heceleme** (`analyze`): harekeli harf heceyi başlatır; cezimli harf, şeddenin ilk sesi ve uzatma harfi önceki heceye katılır.
Tanınmayan tek işaret, harekesi olmayan ve uzatmayan harf, uzun sesten sonra med işaretsiz cezim ya da şedde (okunmayan elif
olabilir), yeri belirsiz med işareti gibi her durumda null döner: kelime bütün gösterilir, otomatik soru sorulmaz. Hesap tek
kelimeye bakar; komşu kelime yüzünden değişen okunuşu bilmez, öyle kelimeler müfredata seçilmez. Sure ekranında (07)
kullanılacaksa bu sınır ayrıca ele alınmalıdır.

**Gösterim** (`MarkedWord.jsx`): kelime tek parça metindir; renk yazının içinden geçirilir. Bu yüzden harf eklenmez, birleşim ve biçim
değişmez. Alt çizgiler hecelerin yerini renksiz de gösterir; şeddeli harfin altında iki hecenin çizgisi birden durur.

**Otomatik denetlenen sorular:** ra (kalın/ince), hemze (hangi harf), uzatan elif, vav, ye/çeker ve âsar (hangi harf uzuyor). Uzayan
başka harf, şeddeli harf, cezimli vav/ye ve sondaki he yanlış seçenek olarak gösterilmez. İkiden az seçenek kalan kelime ve öteki
dokuz kural okuma ve kendini değerlendirmeyle sorulur. Yuvarlak te, lâm-elif ve vav/ye şeklindeki elifte yanıt her kelimede
aynı olduğu için seçenek sorulmaz. Kural sorusunda süre dereceyi etkilemez.

**Kalkale:** cezimli ق ط ب ج د bulunan kelimede "bu sesi kâriden dinleyip aynısını yap" yazar.

**Hata bildirimi** kural sorusunda kelimenin adresini de yazar. **Kayıt ve hoca:** kontrol etmeden yapılan kayıtta yalnızca kendi sesi çalar. Kural sorusunda kaydedilen, ekrandaki kelimedir (`kelime-s-a-k`). Hoca "tekrar çalış" derse kelime değil kuralı yeniden sorulur.

Gerçek paketle denetim (paket ve çıktılar depoya girmez):
```bash
node scripts/check-rules.mjs            # heceler ve yanıt anahtarları, Medine yazımından ayrı hesapla
npm run build && node scripts/screenshot-rules.mjs   # 15 dersin görüntüsü; boyanınca biçimi değişen kelime
node scripts/simulate-learn.mjs --karsilastir        # birikim ve ayar denemeleri
```

## Ders nasıl kurulur
- **Günlük ders:** ısınma (zamanı gelen tekrar), yeni, okuma, anlama, dinleme. Süreler basamağa göre
  `shares` tablosundadır. Kelime tekrarı okumada, anlam tekrarı anlamadadır. Boş kalan süre kalan
  tekrarlara gider.
- **Sınır:** Bir günün bütün dersleri birlikte 900 saniyeyi aşmaz (adım başına tahmini süreyle).
- **Kısa ders:** en çok 180 saniye, yalnızca zamanı gelen tekrarlar.
- **Ölçüm:** 7 günde bir, yeni konu yerine uzun süredir sorulmamış ögeler (kelime dışında). Ölçülecek öge
  yoksa ya da ders yarıda kalırsa sonraki güne kalır. Öğrenilmemiş anlam ölçüme girmez (7 günlük arası bozulurdu).
- **Zamanı gelmeden sorulan öge** (ölçüm, kelime alıştırması) doğru yanıtlanırsa tekrar günü değişmez;
  yanlışsa ertesi gün gelir.
- **Yanlış yanıt:** süre kaldıysa ders sonunda bir kez daha sorulur.
- **Birikim:** en çok bekleyen önce sorulur, günlük sınır kalanı ertesi günlere bırakır. Birikim iki
  dersin tekrar süresini (ısınma + okuma + anlama) aşınca yeni konu durur.
- **İkinci ders:** aynı gün yalnızca kalan tekrarlar gelir; yeni konu ve boş süreyi dolduran kelime
  alıştırması günde bir kezdir.
- **Yarım ders** aynı gün, ya da gece yarısını geçtiyse son dokunuştan sonra 4 saat içinde, kaldığı
  adımdan sürer ve başladığı güne yazılır. Ekranda açık kalan ders için de aynıdır.
- **Gece yarısı:** dün başlayan ders bitince yeni günün dersi 4 saat sonra açılır; yoksa dakikalar arayla iki
  ders "iki ayrı gün" sayılırdı. Daha eskisi kapanır; yanıtlar durur, kalan ögeler yeni
  derste gelir. Ders sürerken metin paketi kullanılamaz olursa kelimeli adımlar atlanır, sonraki günlerde gelir.

## Hazır ve öğrenildi
| Tür | Öğrenildi |
|---|---|
| `harf` | İki ayrı günde: üç konum, en az %90 doğru, ortalama en çok 3 saniye |
| `hece` | Harf gibi, konumsuz |
| `kelime` | İki ayrı günde en az %90 doğru (yöntem belgesinde okuma için sayı yok; bu motorun kararı) |
| `kural` | İlk kez görülen son 10 kelimenin en az 9'u. Örnekler bitince baştan sayılır |
| `anlam` | En az 7 gün aradan sonra ilk soruda hatırlama |
| Sure | Akıcı okuma beyanı ve anlamların en az %90'ı (`isSurahLearned`; ekranı 07 ve 09'da) |

"Hazır", ön koşul için yeterli demektir: iki ayrı günde doğru; **hız aranmaz**, yoksa yavaş ama doğru
okuyan ilerleyemezdi. Kural için hazır = öğrenildi. Basamak, içindeki bütün ögeler *hazır* olunca geçilir
ve geri inmez. Öge hazır olana kadar her gün, öğrenilene kadar en geç 7 günde bir sorulur;
unutulan öge her zaman ertesi gün gelir.

Harf ve hecede dereceyi yanıt belirler: yanlış → unuttum, doğru ama 6 saniyeden yavaş → zorlandım, doğru →
hatırladım. Kelimede kullanıcı seçer: Okuyamadım = unuttum, Zorlandım = zorlandım, Okudum = hatırladım.
Sesli soruda süre, sesin ilk kez bitmesinden sayılır.
Seçenekler daha önce gösterilmiş ögelerdendir; bunlar ikiden azsa en az üç seçenek olsun diye tamamlanır.

## Sesler
**Harf ve hece** sesi hocanın kaydındandır ve **yalnızca hocanın onayladığı satır** derste çalar; yapay ses yoktur. Onaylı ses varsa soru "duy, yazılışını
seç"tir; yoksa ya da çalınamazsa yazılışla sorulur ve adım sessiz olduğunu söyler. Görsel soruda sorulan biçim doğru
seçenekle aynı görünmez: yalnızca öncesine bağlanan harflerde (ا د ذ ر ز و) başta hâli sorulurken bağlı hâl gösterilir.
Bütün yazılışların görüntüsü ve denetimi: `node scripts/check-glyphs.mjs`.

**Kaydın bölünmesi** (`teacher.js`; düzen `docs/hoca/okuma-listesi.pdf`, 26 vav, 27 he):
1. Ses ile sessizlik, kaydın kendi gürültü düzeyine göre ayrılır; söz içindeki kısa duraklama birleştirilir.
2. Satır araları belirgin uzunsa satırlar oradan, değilse yalnızca **tam 140 ses ve düzgün aralıklarla** ayrılır. Tek
   uyuşmazlıkta hiçbir satır verilmez: bir eksik ses, sonraki bütün harfleri kaydırırdı.
3. Beş sesi olmayan ya da aralığı aykırı satır "eksik" kalır. Sesin uzunluğu türüne (numara, ad, hece) göre aykırıysa ya da
   içinde kısa bir duraklama varsa iki ses bitişik okunmuş olabilir ("yedi-cim", hemen düzeltilen yanlış hece); numara
   doğru duyulsa da harfler kaymış olabileceğinden bu satırı **yalnızca hoca** onaylayabilir.
4. **Ön eleme:** kullanıcı numarayı, dört sesi ve **sonraki satırın numarasını** dinleyip doğrular; satır "hoca onayı bekliyor"
   olur, derste çalmaz. İki uçtaki numara
   satırın başka satırla karışmasını önler. 
5. **Hoca onayı:** hoca yanındaysa "Hocam" seçiliyken satır satır, değilse "Hocaya dinlet" ile. İkincisi kesilen parçaların
   kendisini (numara, ad, üstün, esre, ötre) sırasıyla tek WAV'da birleştirip paylaş menüsüne verir; biçim sıkıştırmasız
   PCM'dir, her telefon açar. Hoca okuma listesiyle karşılaştırıp yanlış satırları söyler, kalanı tek soruyla onaylanır.
   Onay gönderilen dosya özeti ve kesim aralığına bağlıdır; sonradan kesimi değişen satır onaylanmaz. Aynı anda tek gönderim
   yanıt bekler, yoksa ilk dosyanın yanıtı hocanın duymadığı satırları onaylardı. Kesimi değişen satırın
   eski onayı da düşer. Hocanın yanlış bulduğu satırı kullanıcı açamaz; eski yedek ya da silip yükleme de reddi kaldırmaz.

Sınırları (yalnızca hoca onayı yakalar):
- Aynı satırda sırası değişmiş ya da biri atlanıp yerine başkası okunmuş sesler (esre ile ötre, üstün iki kez).
- 28. satırda ve tek satırlık dosyada sonraki numara yoktur: eksik sesin yerini sondaki başka bir ses doldurabilir.
- 30 ms'den kısa arayla düzeltilen, çok kısa yanlış hece.

"Aday" bir öneridir, eşleşme değildir: satırları yer değiştirmiş ya da hataları sayıca birbirini götüren kayıtta aday yanlış
olabilir; numara onayı bunu eler. Eşikler tonlarla sınandı, **gerçek hoca kaydıyla denenmedi**. Gürültülü odada zayıf başlayan
sesin (sürtünmeli harfler) başı kısalabilir; hoca dinlerken buna da bakmalıdır.

**Saklama:** Onaylanan dört ses dosyadan kesilip WAV olarak `quran-app-sounds` IndexedDB'sinde durur (`files` asıl dosya,
`clips` onaylı parçalar, `takes` kullanıcının öge başına son kaydı). Parça, onaylanan dosya ve aralıkla aynı değilse
çalınmaz. Yeni kayıt yüklenince satırlar yeniden kontrol bekler; kullanıcı yeni sesi doğrulayana kadar derste önceki hoca onaylı parça çalar. Sesler yedeğe girmez ve hiçbir isteğe konmaz (`tests/e2e/learn-sounds.spec.js` bütün istekleri denetler).
"Hocaya dinlet" dışında hocanın sesi cihazdan çıkmaz. "Hocaya gönder" kullanıcının kendi kaydını telefonun paylaş menüsüne verir.

**Kelime** sesi kâri kaydındandır; şüpheli kesim ve hiç denetlenmemiş kelime çalınmaz. Kesimlerin denetimi `docs/MUFREDAT.md` → Sesler.

## Kayıt biçimi
Gün sayıları 1970-01-01'den bu yana yerel takvim günüdür:
`new Date(gün * 864e5).toISOString().slice(0, 10)`.

`quran-app:learn` (tek anahtar; ders adımı ile öge kaydı birlikte yazılır):

| Alan | Anlamı |
|---|---|
| `v` | Biçim sürümü: 1. Biçim değişirse artırılır ve `store.js`'e eski sürümden geçiş yazılır |
| `stage`, `measured`, `newDay` | Basamak, son ölçüm günü, yeni konu verilen son gün |
| `items[id]` | `card` {`s` kalıcılık, `d` zorluk, `last`, `due` gün, `r` tekrar, `l` unutma}; `ok`/`good` önceki doğru / doğru ve hızlı gün sayısı; `ready`; `learned` gün ya da null; `t` son çalışılan gün {`d` gün, `n` soru, `k` doğru, `ms` doğruların süresi, `w` en kötü yanıt, `p` konumlar, `b` günün başındaki kart, `g` ondan önce çalışılan gün, `due` zamanı gelmiş miydi}; kuralda `x` görülen örnek, `w` son 10 sonuç |
| `lesson` | Yarım ders: `kind`, `measure`, `day`, `steps`, `at`, `touched` (ms), `cap`/`sec` sınır ve plan süresi, `n`/`ok`/`neu`. Adım: `b` bölüm, `k` tanit/soru/dinle, `i` öge, `p` konum ya da örnek, `v` ayet, `r` yeniden sorulan |
| `last` | Biten son dersin özeti: `day` başladığı gün, `end` bittiği an (ms), `kind`, `n`/`ok`/`neu` |
| `log[gün]` | Son 120 gün, aşağıda |
| `weeks[hafta]` | Daha eski günlerin toplamı: `days` ders yapılan gün, `sec`, `rev`, `rem`, `neu`, `q`, `ok`. Hafta = ⌊(gün + 3) / 7⌋, pazartesi başlar |

`quran-app:learn-reports`: `[{ at, item, step, note, content }]`; en çok 200 bildirim, not en çok 300 karakter.

`quran-app:learn-sounds` (sesin kendisi değil, bilgisi; `v` 1):

| Alan | Anlamı |
|---|---|
| `main`, `own[satır]` | Asıl kaydın ve tek satırlık dosyaların kimliği: SHA-256 özeti; tek satırlıkta `özet.satır` |
| `files[kimlik]` | `ms` uzunluk; `only` satır ya da null; `sounds` [başlangıç, bitiş, içteki duraklama] ms; `starts` satır → ses sırası; `dropped` yok sayılan sesler; `checked` tek tek dinlenmiş satırlar |
| `rows[satır]` | `file` kimlik, `number` numaranın ve `cut` dört sesin kesim aralığı, `day` gün, `by`: hoca (derste çalar), ben (numarası doğrulandı) |
| `refused[satır]` | Hocanın bu satırda yanlış bulduğu seslerin listesi (`file`, `cut`); düzeltilmişi onaylansa da silinmez. Yedek geri yüklenirken bu cihazdaki retler korunur (`refusals.js`) |
| `sent`, `sends` | Yanıtı beklenen gönderim: `no` (dosya adındaki sıra), `day`, `wrong` yanlış işaretliler, `rows[satır]` = `file`, `number`, `cut`; yoksa null. `sends` bugüne dek gönderilen dosya sayısı |

Aynı dosya yeniden yüklenince özetinden tanınır, onaylı satırlar aynı aralıklardan kesilir.

`quran-app:learn-sent`: hocaya gönderilip yanıtı beklenen ögeler `[{ id, day }]`. "Tekrar çalış" dendiğinde ögenin
yalnızca tekrar günü bugüne çekilir (`askAgain`).

`quran-app:learn-bozuk-<ms>` (ses bilgisinde `quran-app:learn-sounds-bozuk-<ms>`): okunamayan kaydın aslı. Okuma sağlam ögeleri kurtarır, aslını buraya koyar.
Kopya alınamıyorsa ya da kayıt yeni sürümdense hiçbir şey yazılmaz ve ders açılmaz. Hepsi yedeğe
kendiliğinden girer. Başka sekmede değişen kaydın üstüne yazılmaz.

### Günlük satırı ve Ar-Ge soruları
`l` biten ders, `half` kapanan yarım ders, `load` verilen yük (tahmini sn), `sec` adımların ekranda geçen süresi (sn), `rev` zamanı
gelen tekrar, `rem` bunlardan hatırlanan, `neu` yeni öge, `q`/`ok` soru/doğru, `due` günün başındaki
birikim (sn), `m` ölçüm [soru, doğru], `x` ikililer `"id|id"` → [birlikte sorulma, karıştırma].
Ders sonunda yeniden sorulan adım `m` ve `x`'e girmez (doğrusu az önce gösterilmiştir).

| Soru | Nereden |
|---|---|
| Karışan ikililer | `x`: `1 - karıştırma / sorulma`. Geçmiş günlerde yalnızca hata olan ikililer tutulur |
| Ders günleri | `l > 0` olan günler; eskisi `weeks.days` |
| Hatırlama oranı | toplam `rem` / toplam `rev` |
| Birikim | `due` |
