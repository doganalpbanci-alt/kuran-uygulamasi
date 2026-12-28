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

## Yapılacaklar
`docs/OTURUM-PLANLARI.md` 2. oturum listesi geçerlidir. Ek olarak:
- [ ] Lisans kararı: Diyanet metni, açık kopya, GPL kelime verisi ve yazı tipi için ayrı ayrı; belirsizlik varsa dur ve bildir
- [ ] Yazı tipi depoya konmadan önce serbest seçenekleri (ör. Scheherazade New, Amiri Quran) çeker ve secavend işaretleriyle görüntülü karşılaştır
- [ ] Önbellek geçişi
- [x] Ara iş: "kaldığı ayetten devam" hatası (`src/lib/progress.js` `verseIndex` alanını atıyor); testiyle birlikte düzelt, eski kayıtların biçimi okunmaya devam etsin

- [ ] Diyanet Word karşılaştırması tek komut: `node scripts/compare-diyanet.mjs <dosya.docx>`; her ayeti karakter karakter karşılaştırır, farkları ayet ayet listeler. Word dosyası depoya konmaz

## Word dosyası gelmeden nereye kadar
Dosyayı kullanıcı P oturumuna verecek. O zamana kadar açık kopya **geçici** kaynaktır: veri, eşleme,
yazı tipi, önbellek ve testler onunla hazırlanır. Karşılaştırma betiği uydurma küçük bir .docx ile
test edilir; gerçek karşılaştırmayı P oturumu çalıştırır. Bu karşılaştırma temiz çıkmadan yeni metin
yayımlanmaz ve oturum "bitti" sayılmaz.

## Kapsam dışı
- Türkçe kelime anlamları (08), ders ekranları (03), quran.com verisinin taşınması (E1)
- Arapça metni elle düzeltmek: fark kaynağa ve gerekçeye bağlanamıyorsa dur

## Bitiş noktası
- [ ] `docs/OTURUM-PLANLARI.md` 2. oturumun "Bitti sayılması için" listesindeki her madde kanıtıyla sağlanmış
- [ ] Eski önbelleği olan tarayıcı yeni metne geçiyor (otomatik test)
- [ ] `npm run check` geçiyor; bağımsız inceleme ve `/code-review` temiz

## Senin test adımların
1. Fâtiha'yı aç, evdeki mushafla yan yana koy → yazım aynı.
2. Dinle → vurgu okunan kelimeyi izliyor.

## Sonuç
*(oturum sonunda doldurulur)*
