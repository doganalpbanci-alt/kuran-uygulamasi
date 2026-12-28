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
| `audio.js` | Kâri kaydındaki yer (tek tarayıcı bağımlısı dosyalar bu ve `store.js`) |

Motor saate bakmaz: `now` hep dışarıdan verilir. Ekran: `LearnScreen.jsx`, `LearnStep.jsx`.

## İçerik biçimi (`src/data/ogren.json`)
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
| `part` | Aynı gün birlikte verilen parça. Bir parçanın ögeleri listede art arda durur. Harf, hece ve kuralda bir günde tek parça açılır; `kelime` okuma alıştırmasıdır, parça ve sayı sınırı yoktur (okuma süresi sınırlar) |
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
- **Ekranı olan türler `harf`, `hece`, `kelime`dir.** `kural` ve `anlam` motorda hazır, ekranı yok;
  test bu türlerin içeriğe erken girmesini engeller. Onları ekleyen oturum `LearnStep.jsx`'e ekranını yazar.

### Metin kapısı
Kelimenin metni yalnızca onaylı paketten okunur. Öge şu hâllerde gizlenir ve ekranda sayısı söylenir:
adres pakette yok; kelime bitişik yazılmış ya da bölünmüş; kelimede ön koşulların öğretmediği **tek bir
işaret bile** var. Yani `needs` eksikse öğrenciye yanlış kelime çıkmaz, kelime hiç çıkmaz. Paket
yoksa `kelime`, `kural` ve `anlam` tamamen kapalıdır. Kuralda tek örnek uymazsa kuralın tamamı, gizli bir ögeye
bağlı ögeler de onunla birlikte gizlenir.

Gerçek paketle hangi kelimelerin gizlendiğini görmek ve ekran görüntüsü almak:
`npm run build && node scripts/screenshot-learn.mjs paket.json`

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
hatırladım. Kelimede kullanıcı seçer.
Seçenekler daha önce gösterilmiş ögelerdendir; bunlar ikiden azsa en az üç seçenek olsun diye tamamlanır.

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

`quran-app:learn-bozuk-<ms>`: okunamayan kaydın aslı. Okuma sağlam ögeleri kurtarır, aslını buraya koyar.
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
