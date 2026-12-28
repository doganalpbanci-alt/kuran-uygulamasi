# HANDOFF-02 — Doğrulanmış metin ve kelime verisi

**Dal:** `claude/02-metin-verisi` · **Riskli adım:** deploy (yayını P oturumu yapar)

## Amaç
Okuma ekranını ve bütün dersleri Türkiye mushaf yazımına (Diyanet) geçirmek; hatasızlığı her yayında
otomatik ölçülen kelime verisi kurmak.

## Okunacaklar
- `CLAUDE.md`
- `docs/OTURUM-PLANLARI.md` → "Her oturumda geçerli kurallar" ve "2. Doğrulanmış metin ve kelime verisi"
- `docs/OGRENME-YONTEMI.md` → "Hangi yazımla öğreneceksin"
- `README.md` → "Veri mimarisi", "Veri doğrulama", "Kelime imleci"
- `vite.config.js` (önbellek kuralları), `src/lib/dataStore.js`

## Bilinenler (P oturumunun ön incelemesi; yeniden ölç, olduğu gibi kabul etme)
- Diyanet Word metni: `kuran.diyanet.gov.tr/yayinlarimiz`. Bulut ortamından bu siteye bağlantı kesiliyor; dosyayı kullanıcı indirip verir.
- Açık kopya: `github.com/alperenugus/Kuran` (CC BY 4.0; `text` Hamdullah kodlaması, `text_unicode` standart kodlama). 25 ayette basılı mushafa göre düzeltme yaptığını söylüyor (`scripts/build.py` → `CORRECTIONS`).
- Yazı tipi "Shaikh Hamdullah Mushaf": hakları saklı. Adres `webdosya.diyanet.gov.tr/kuran/kuranikerim/dosyalar/font/KuranKerimFontHamdullah.ttf`, CORS açık.
- Çapraz kontrol: Tanzil Uthmani 1.1 (CC BY 3.0). Ön ölçüm: 393 ayette kelime bölünmesi, 42 ayette elif dışında harf farkı.
- Kelime çözümlemesi: Quranic Arabic Corpus (`mustafa0x/quran-morphology`, GPL); 77.429 kelime. quran.com ile bölünmesi Tanzil'den farklı 4 ayet: 2:181, 8:6, 13:37, 37:130.
- **Önbellek tuzağı:** `/data/` dosyaları CacheFirst ile süresiz saklanıyor. Metin değişince eski indirmeler telefonda kalır; sürüm/önbellek adı değişmeli ve eskiden yeniye geçiş test edilmeli.

## P kararı (2026-12-28)
Uygulama oturumu, Diyanet metninin yayın izninin kaynak metinle çözülemediğini bildirdi (FSEK Ek Madde 8,
633 sayılı Kanun). P oturumu iki maddeyi doğruladı ve şunlara karar verdi (P adına işlendi):
1. **Diyanet yazımlı metin depoya, dala ve siteye girmez**; kişisel dosya olarak yalnızca kullanıcının
   telefonuna yüklenir. Paketi P oturumu, kullanıcının indirdiği Word dosyasından üretir. Açık kopya
   yalnızca yerelde çapraz kontrol içindir.
2. Depoda yalnızca doğrulanmış paketin SHA-256 özeti ve sürümü durur; özeti tutmayan paket reddedilir.
   Özet, Word karşılaştırması temiz çıkınca girer. Yol geneldir: 5. oturumun hoca sesleri de buradan yüklenecek.
3. Paket yokken Medine metni; paket varken Türkiye yazımı varsayılan, Medine seçenek. Yedek paketi içermez,
   eksik olduğunu söyler.
4. Corpus verisi ayrı dosyada, GPLv3 bildirimiyle. CI testleri gerçek Diyanet metni içermez; 6.236 ayetlik
   doğrulama yerel komuttur, P çalıştırır.
5. Yazı tipi Scheherazade New (OFL). `/data/` dosyaları değişmiyorsa önbellek geçişi gerekçesiyle kapatılır.
6. Diyanet'e izin isteme metni hazırlanır.

## Yapılacaklar
`docs/OTURUM-PLANLARI.md` 2. oturum listesi geçerlidir. Ek olarak:
- [x] Lisans kararı: Diyanet metni, açık kopya, GPL kelime verisi ve yazı tipi için ayrı ayrı; belirsizlik varsa dur ve bildir
- [x] Yazı tipi depoya konmadan önce serbest seçenekleri (ör. Scheherazade New, Amiri Quran) çeker ve secavend işaretleriyle görüntülü karşılaştır
- [x] Önbellek geçişi: `/data/` dosyaları değişmedi, eski indirmeler geçerli; yeni metin önbellekte değil IndexedDB'de
- [x] Metin paketi: üretici, uygulamada yükleme, özet denetimi, yazım seçimi
- [x] Kelime eşlemesi, Tanzil çapraz kontrolü, kök/temel biçim/sıklık/ses bağı
- [x] Kaynaklar ve izinler ekranı; Diyanet'e izin isteme metni
- [x] Ara iş: "kaldığı ayetten devam" hatası (`src/lib/progress.js` `verseIndex` alanını atıyor); testiyle birlikte düzelt, eski kayıtların biçimi okunmaya devam etsin

- [x] Diyanet Word karşılaştırması tek komut: `node scripts/compare-diyanet.mjs <dosya.docx>`; her ayeti karakter karakter karşılaştırır, farkları ayet ayet listeler. Word dosyası depoya konmaz

## Word dosyası gelmeden nereye kadar
Dosyayı kullanıcı P oturumuna verecek. O zamana kadar açık kopya **geçici** kaynaktır: veri, eşleme,
yazı tipi, önbellek ve testler onunla hazırlanır. Karşılaştırma betiği uydurma küçük bir .docx ile
test edilir; gerçek karşılaştırmayı P oturumu çalıştırır. Bu karşılaştırma temiz çıkmadan yeni metin
yayımlanmaz ve oturum "bitti" sayılmaz.

## Kapsam dışı
- Türkçe kelime anlamları (08), ders ekranları (03), quran.com verisinin taşınması (E1)
- Arapça metni elle düzeltmek: fark kaynağa ve gerekçeye bağlanamıyorsa dur

## Bitiş noktası
- [ ] 6.236 ayetin tamamı Diyanet'in Word dosyasıyla birebir aynı — **P oturumunda, Word gelince**
- [x] Tanzil ile çapraz kontrolde açıklanmamış fark 0 (açık kopyayla; Word'den üretilen pakette yeniden ölçülür)
- [x] Bütün işaretler doğru görünüyor: çeker, secavend, med — ekran görüntüsüyle; basılı sayfayla yan yana bakış P'de
- [x] Tek harekesi değişen paket uygulamada reddediliyor, üreticide de paket çıkmıyor
- [x] 77.429 kelimenin tamamı Türkiye yazımındaki karşılığına bağlı
- [x] 12 kâride kelime takibi çalışıyor
- [x] Yeni eklenen her verinin kaynağı ve izni yazılı
- [x] Eski sürümü ve önbelleği olan tarayıcı yeni sürüme geçiyor, sure internetsiz yeni yazımla açılıyor
- [x] `npm run check` geçiyor; bağımsız inceleme ve `/code-review` bulguları düzeltildi

## Senin test adımların
1. Ayarlar → Arapça yazımı → Metin paketini yükle; P oturumunun verdiği dosyayı seç.
2. Fâtiha'yı aç, evdeki mushafla yan yana koy → yazım aynı.
3. Dinle → vurgu okunan kelimeyi izliyor.

## Sonuç
**Durum: Word karşılaştırması bekliyor** (P oturumu). Diğer maddeler tamam.

**Ne yapıldı**
- Türkiye yazımı uygulamaya bir **metin paketi** (tek dosya) olarak yükleniyor. Uygulama yalnızca SHA-256
  özeti (dosyanın parmak izi; tek bayt değişse değişir) onaylı olanı açıyor. Şu an onaylı paket yok.
- Word karşılaştırması, paket üretimi, Tanzil çapraz kontrolü ve telefon görüntüsü birer komut:
  `docs/TURKIYE-YAZIMI.md`.
- Kelime verisi `src/data/kelime.json`; kök, temel biçim, sıklık ve ses bağı `src/lib/words.js`.
- "Kaldığı ayetten devam" üç dinleme biçiminde de çalışıyor; çalarken çıkınca da yer korunuyor.

**Kanıt** (açık kopyayla ölçüldü; Word'den üretilen pakette P yeniden ölçer)
| Madde | Sonuç |
|---|---|
| Kelime eşlemesi | 77.429/77.429, kaymış sınır 0; bağımsız inceleme kendi betiğiyle aynı sonucu buldu |
| Tanzil | açıklanamayan 0; 40 ayette harf farkı, 16 ayette okunuş farkı gerekçeli |
| Tek hareke | üretici ve uygulama reddediyor (`tests/unit/text-tools`, `tests/e2e/package`) |
| 12 kâri | her ayette zaman sayısı = kelime sayısı; 77.429 kelimenin hepsinde en az bir kâride ses var |
| Eski sürümden geçiş | 02b803b derlemesinden yeni derlemeye elle denendi: kayıtlar durdu, sure internetsiz yeni yazımla açıldı. Önbellekteki sure için kalıcı test var |
| `npm run check` | geçti |

**Kararlar**
- Karşılaştırma harf harf değil okunuş dizisiyle: iki yazım aynı sesi farklı harfle gösterdiği için harf
  karşılaştırması gerçek hatayı binlerce zararsız fark arasında gizlerdi.
- Kelime sınırları paketin içinde; tek özet hem metni hem eşlemeyi güvenceye alıyor.
- `/data/` dosyaları değişmediği için önbellek adı değişmedi.
- Lisans kararları: `docs/KAYNAKLAR.md`. İzin metni: `docs/DIYANET-IZIN-METNI.md`.

**Kalan (P oturumu)**
1. `compare-diyanet.mjs` ve `build-package.mjs`'i gerçek Word ile çalıştırmak. Word'ün düzeni görülmediği
   için sure adı ve ayet numarası maddeleri çıkabilir; anahtarların anlamı `docs/TURKIYE-YAZIMI.md`'de.
2. ق ve قف durakları (186 yer) Diyanet'in kendi yazı tipinde görünmüyor, uygulamada görünüyor. Basılı
   s. 395 (29:1) ve s. 574 (74:15) ile karşılaştırmak.
3. Görüntüleri basılı sayfayla yan yana koymak; `--onayla`, yayın, paketi kullanıcıya vermek.

**Not (P'ye)**
- Yazı tipi ayarı bugün etkisiz (OTURUMLAR.md → Ara işler).
- Hocaya gösterilecek sayfalar için paket yüklü uygulama yeterli.
