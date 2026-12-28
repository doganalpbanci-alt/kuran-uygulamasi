# HANDOFF-03 — Öğrenme motoru

**Dal:** `claude/03-ogrenme-motoru` · **Riskli adım:** deploy (yayını P oturumu yapar)

## Amaç
Günlük dersi kuran, tekrar zamanını hesaplayan ve ilerlemeyi kaybetmeyen bölüm. İçerik değil motor:
örnek içerik yalnızca 1. harf grubudur (ا ل م ن).

## Okunacaklar
- `CLAUDE.md`
- `docs/OTURUM-PLANLARI.md` → "Her oturumda geçerli kurallar" ve "3. Öğrenme motoru"
- `docs/OGRENME-YONTEMI.md` → tamamı (ders akışı, eşikler ve Ar-Ge karar kuralları buradan gelir)
- `docs/TURKIYE-YAZIMI.md` → "Doğruluk kapısı"
- `src/lib/storage.js`, `backup.js`, `packages.js`, `arabicText.js`, `words.js`, `prefs.js`; `src/App.jsx`, `src/components/SurahList.jsx`

## P kararları
- **Kur'an kelimesi içerik dosyasına yazılmaz, adresle gösterilir** (sure:ayet:kelime dizini). Metin,
  onaylı metin paketinden okunur; paket yoksa kelime alıştırması açılmaz ve nedeni söylenir. Medine
  yazımı derslerde yerine geçmez. Tek harf ve harekeli heceler ayet değildir, içerikte yazılabilir.
- **Ses uydurulmaz:** kelime sesi `wordAudio` ile kâri kaydından. Tek harf ve hece sesi henüz yok
  (hoca paketi, 05); ilgili adım sessiz çalışır ve bunu söyler.
- Örnek içerik "deneme" etiketlidir; harf anlatımı ya da kural cümlesi yazılmaz (04'ün işi).
- Tekrar zamanı için açık kaynak `ts-fsrs` (MIT); kendi algoritmanı yazma.
- "Öğren" bu oturumda yayına **kapalı** çıkar: Ayarlar'da "Öğren (deneme)" anahtarı, varsayılan kapalı.
  Kapalıyken ana ekran bugünküyle aynı.

## Yapılacaklar
- [x] Motor arayüzden bağımsız saf modüllerde; saat dışarıdan verilir (testte sanal gün)
- [x] İçerik biçimi: öge türleri (harf, hece, kelime okuma, kural, anlam), ön koşullar, kaynak alanı zorunlu; biçimi ve ön koşul döngüsünü denetleyen test
- [x] Günlük ders: ısınma, yeni, okuma, anlama (3. basamağa kadar süresi okumaya gider), dinleme; ayrıca 3 dakikalık kısa ders ve haftada bir yeni konusuz ölçüm günü
- [x] "Öğrendim" eşikleri ve basamak geçişi `docs/OGRENME-YONTEMI.md`'deki sayılarla, tek ayar dosyasında
- [x] Ara verince biriken tekrarı günlere yaymak; birikim iki günlük dersi aşınca yeni konuyu durdurmak
- [x] Kayıtlar `quran-app:` önekiyle (yedeğe kendiliğinden girer); sürüm numarası, bozuk kayıtta mevcut veriyi koruyan okuma, depolama sınırını aşmayan özet günlük (Ar-Ge tablosundaki soruları yanıtlayacak kadar: karışan ikililer, ders günleri, hatırlama oranı, birikim)
- [x] Yarıda kapanan dersin aynı adımdan sürmesi; aynı günde ikinci ders ve gece yarısı geçişi
- [x] Ders ekranı: mevcut görsel dille, telefon öncelikli, tek elle kullanılabilir, en az 44 px dokunma alanı, renk tek başına anlam taşımaz
- [x] Her derste "Hata bildir": ögenin kimliği ve kısa not kayda, oradan yedeğe girer
- [x] `docs/OGRENME-MOTORU.md`: içerik biçimi ve kayıt biçimi (04 ve 05 buna göre yazacak)

## Kapsam dışı
- Bütün harfler, kural anlatımı, kelime anlamları, ses kaydı alma, hoca ses paketi
- Ara işler listesindeki yazı tipi ayarı

## Bitiş noktası
- [x] 60 günlük sanal kullanım (düzenli, atlanan günler, iki haftalık ara, hep yanlış, hep doğru): günlük yük sınırı hiç aşılmıyor, takılı kalan öge yok
- [x] Yarıda kapatılan ders kaldığı yerden sürüyor (tarayıcı testi)
- [x] İnternetsizken metin, tekrar ve önceden indirilen sesler çalışıyor; eksik ses açıkça söyleniyor
- [x] İlerleme yedekten birebir geri geliyor
- [x] Telefon boyutunda bir ders baştan sona hatasız tamamlanıyor; görüntüler açık ve koyu temada
- [x] Anahtar kapalıyken mevcut ekranlar aynı (önce/sonra görüntüleri)
- [x] `npm run check` geçiyor; bağımsız inceleme ve `/code-review` temiz

## Senin test adımların
1. Ayarlar → "Öğren (deneme)" → aç; ana ekranda "Öğren"e dokun, dersi bitir.
2. Ertesi gün yeniden aç → dünkünün tekrarı geliyor.

## Sonuç
**Yapıldı (2026-12-28).** Ders motoru, "Öğren" ekranı ve 1. harf grubundan deneme içeriği (4 harf, 9 hece,
5 kelime adresi) hazır. Yayın P oturumunda.

### Kanıt
| Bitiş maddesi | Kanıt |
|---|---|
| 60 günlük kullanım | `tests/unit/learn-engine.test.js`: 5 senaryo × 3 içerik (örnek, paketsiz örnek, 558 ögelik uydurma), günde üç ders denemesi. Günlük yük hiçbir gün 900 sn'yi aşmadı; zamanı gelen her öge soruldu. 250 günlük ek test: hızlı da yavaş da okuyan her ögeye ulaşıyor. Yük, adım başına **tahmini** süredir |
| Yarıda kapatılan ders | `tests/e2e/learn.spec.js`: aynı adım, aynı seçenekler; "Devam"dan önce kapatılan yanıt da kayıtlı; ertesi gün arkadan dönüş |
| İnternetsiz | Service worker'lı test: ağ kesikken metin, tekrar ve indirilen üç kelime sesi çalışıyor; silinen dördüncü için "Bu ses indirilmemiş ve internet yok" |
| Yedek | Yarım ders ve hata bildirimi boş profile birebir geri geliyor, ders aynı adımdan sürüyor |
| Telefonda tam ders | Pixel 7 boyutunda harfli ve kelimeli ders baştan sona; ders düğmeleri en az 44 px. Görüntüler açık ve koyu: `npm run build && node scripts/screenshot-learn.mjs` |
| Anahtar kapalıyken | Önceki sürümle (`a916045`) yan yana, açık ve koyu temada piksel karşılaştırması: ana ekran, günlük okumalar, yer işaretleri ve okuma ekranı **aynı**. Farklı olan iki ekran: Ayarlar (yeni anahtar) ve Kaynaklar (`ts-fsrs` lisans satırı) |
| Kontrol | `npm run check`: lint temiz, 150 birim, 38 tarayıcı testi geçti |
| İnceleme | Bağımsız inceleme ve dokuz `/code-review` turu; bulgular düzeltildi. Son turdaki iki küçük düzeltme (seçenek sayısı, "Sesi yeniden dene") testle doğrulandı, ardından yeni tur çalıştırılmadı |

### Kararlar
- **Harf ve hece alıştırması görsel eşleştirmedir** ("bu harfin kelime ortasındaki hâlini seç"). Ses ve onaylı harf adı
  olmadığı için ad ya da okunuş yazılmadı. Biçimler Unicode ArabicShaping tablosundan, çizim yazı tipindendir.
- **Metin kapısı:** kelimede öğretilmemiş tek işaret varsa o kelime gizlenir (yanlış göstermek yerine).
- **Basamak ve ön koşul hız istemez**, "öğrenildi" ister. Yoksa 3 saniyeden yavaş ama doğru okuyan ilk basamakta kalırdı.
- **"İki günlük ders"**, iki dersin tekrara ayrılan süresi olarak yorumlandı (1. basamakta 20 dk).
- **Kelime okuma eşiği** yöntemde yoktu: iki ayrı günde en az %90 doğru.
- **Gece yarısı:** dün başlayan ders bitince yeni günün dersi 4 saat sonra açılır; ertesi güne kalan yarım ders kapanır.
- `ts-fsrs` 5.4.2: 6.x Node 24 istiyor, yayın Node 22 kullanıyor.
- `kural` ve `anlam` motorda hazır ama ekranı yok; test bunların içeriğe erken girmesini engeller (06 ve 08-09).

### Kalan
- Gerçek metin paketiyle denenmedi (bu oturumda yok). 5 kelimenin pakette kapıdan geçtiğini
  `node scripts/screenshot-learn.mjs paket.json` ilk satırda söyler.
- Gerçek telefonda ve gerçek kâri sesiyle denenmedi; testte sessiz kayıt kullanıldı.

### Not (P'ye öneri)
- `src/data/packages.json` şu an boş (`metin: null`): onaylı paket eklenene kadar kullanıcı yalnızca harf ve hece görür,
  birkaç gün sonra zamanı gelen tekrar olmayan günler çıkar.
- Yeni okuma kelimesinde günlük sayı sınırı yok, yalnızca süre sınırı var. 04 çok kelime eklerse sınır gerekebilir.
- Kural eşiğinde örnekler bitince baştan sayılıyor; 06'da kural başına 20 ve üstü örnek iyi olur.
