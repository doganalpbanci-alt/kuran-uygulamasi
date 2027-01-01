# HANDOFF-04 — Okuma müfredatı Ar-Ge'si

**Dal:** `claude/04-mufredat` · **Riskli adım:** yok

## Amaç
Kod yazmadan önce ders ders ne öğretileceğini, hangi örneklerle ve hangi kaynağa dayanarak
öğretileceğini kesinleştirmek.

## Okunacaklar
- `CLAUDE.md`
- `docs/OTURUM-PLANLARI.md` → "Her oturumda geçerli kurallar", "Hoca nerede yardımcı olur", "4. Okuma müfredatı Ar-Ge'si"
- `docs/OGRENME-YONTEMI.md` → tamamı
- `docs/OGRENME-MOTORU.md` (03'te yazılır) → içerik biçimi

## Bilinenler
- MEB Kur'an-ı Kerim hazırlık sınıfı kitabı: `tymm.meb.gov.tr/assets/pdf/kuran-i-kerim-hazirlik-sinifi-ders-kitabi_20261003_084911_689.pdf`
- Diyanet uzaktan öğretim programı (2021): `egitimhizmetleri.diyanet.gov.tr` belgeleri
- Kitap sayfaları ve metni depoya konmaz; yalnızca kaynak ve sayfa numarası yazılır.
- İlk 11 surede sakin nun/tenvin kaynaklı yaklaşık 20 ihfa ve idgam yeri, 15 med işareti (ön ölçüm).

- Örnek kelimeleri Türkiye yazımıyla denetlemek için yerelde taslak paket: `node scripts/build-package.mjs --deneme` (çıktısı commit edilmez). Onaylı paket Word gelince üretilecek; adresler o zaman P oturumunda yeniden denetlenir.
- Taslak ve gerçek metin belgede ve commit'te yer almaz; örnek hep adresle yazılır. Tek harf ve hece yazılabilir.

## P kararları
- Motorun yorumları onaylandı: basamak geçişi doğruluk ister, hız istemez; kelime okuma eşiği iki ayrı günde en az %90.
- Bir günde açılacak yeni okuma kelimesi sayısı için bir sınır öner, gerekçesiyle yaz (motorda şimdi yalnızca süre sınırı var). Motor kodunu değiştirme.
- Uygulamadaki `src/data/ogren.json` değişmez; müfredat verisi ayrı dosyada durur ve 05'te uygulamaya alınır.
- Hoca belgeleri uygulamayı bilmeyen birine yazılır: kısa, Türkçe, yazdırılabilir (HTML ya da PDF). Kişi adı içermez. Kontrol listesinde her soru "doğru / yanlış / düzeltme" ile yanıtlanabilir.

## Yapılacaklar
`docs/OTURUM-PLANLARI.md` 4. oturum listesi geçerlidir. Çıktılar:
- [x] `docs/MUFREDAT.md`: ders sırası, her dersin yeni bilgisi, ölçmesi ve kaynağı
- [x] Motorun biçiminde müfredat verisi; örnekler adresle (sure:ayet:kelime), ön koşullar otomatik denetimli
- [x] Hoca için tek sayfalık kontrol listesi ve 112 seslik okuma listesi (yazdırılabilir, sade Türkçe)

## Kapsam dışı
- Ders ekranı, ses kesme, anlam dersleri

## Bitiş noktası
- [x] `docs/OTURUM-PLANLARI.md` 4. oturumun "Bitti sayılması için" listesindeki her madde kanıtıyla sağlanmış
- [x] Bağımsız inceleme her kuralı kaynağındaki sayfadan yeniden okumuş; uyuşmayan 0

## Sonuç
**Yapıldı (2027-01-01).** 35 derslik okuma müfredatı, kaynak sayfalarıyla; ilk 11 surenin tecvid yerleri; hoca için iki
yazdırılabilir sayfa. Uygulama ekranlarında değişiklik yok.

| Çıktı | Yer |
|---|---|
| Ders sırası, kaynaklar, hocaya sorulacaklar | `docs/MUFREDAT.md` |
| Müfredat verisi (motorun biçimi) | `src/data/mufredat.json` |
| İlk 11 surede tecvid yerleri | `docs/ILK-11-SURE-TECVID.md` |
| Hoca kontrol listesi · 112 ses okuma listesi | `docs/hoca/kontrol-listesi.pdf` · `docs/hoca/okuma-listesi.pdf` |
| Üretme ve denetleme | `scripts/build-mufredat.mjs`, `check-mufredat.mjs`, `list-tecvid.mjs`, `build-hoca.mjs` |

### Kanıt
| "Bitti" maddesi | Kanıt |
|---|---|
| 28 harf, 3 hareke, cezim … mukattaa bir derste | `docs/MUFREDAT.md` "İstenen konular hangi derste"; 28 harf ve 84 hece `tests/unit/mufredat.test.js` |
| Lâm-elif, hemzenin yazılışları, ة, ى bir derste | 13, 11, 10 ve 21. dersler. Elif üstünde hemze (8 yer) nadir işaretler sayfasında |
| İşaretlerin tamamı bağlı, açıkta 0 | `node scripts/check-mufredat.mjs`: 69 karakter, açıkta 0 |
| Örnekler Türkiye yazımında, Medine işareti 0 | aynı betik: 748 adres, sorun 0 (**taslak** paketle) |
| Örnek yalnızca öğretilen bilgiyle okunuyor | aynı betik (bilgi düzeyi) + incelemecinin kendi yazdığı ayrı denetçi |
| Her kuralın kaynağı ve sayfası var | 28 kural, 3 hareke, 8 nadir işaret; kaynaksızsa birim testi düşer |
| Her harf için en az 5 kelime kaydı | en azı 18 (ث); her kelimenin zamanı en az 3 kâride var |
| Hoca belgeleri tek sayfa | `pdfinfo`: ikisi de 1 sayfa, A4; görüntüleriyle bakıldı |
| Kontrol | `npm run check` parçaları: lint temiz, 158 birim ve 38 tarayıcı testi geçti |
| İnceleme | Bağımsız alt ajan 65 kaynak sayfasını görüntüsünden yeniden okudu, adresleri kendi denetçisiyle sınadı. İlk turda 4 hata, 7 şüpheli yer buldu; düzeltildi. İkinci tur: kaynağıyla uyuşmayan kural **0**, öğretilmemiş bilgi isteyen örnek **0**. Ardından kalan üç küçük madde düzeltildi ve aynı denetçi son veride yine 0 verdi. `/code-review`: ilk turda 3 bulgu düzeltildi, son turda bulgu yok |

### Kararlar
- **Harf sırası değişti:** ا ل م ن | ه ي و ر | ب ف ع د | ت ك ق س | ح ذ ش ط | ج خ ص ز | ض ث غ ظ. Kelime kapsamı en çok
  3 puan düştü; karşılığında karışan sesler hiçbir grupta yan yana gelmiyor (MEB Elif Ba s. 14), şekil ikilisi 8'den 2'ye indi.
- **Kural sırası** yetişkin programından: cezim, uzatma, şedde, tenvin.
- **Okunabilirlik işaretle değil bilgiyle denetlenir:** motorun kapısı uzatan elifle okunmayan elifi ayıramaz.
- Kaynağın anlatmadığı yazılışlar (takının elifsiz hâli, iki üstünlü ye, çift durak…) örnek seçilmedi, hocaya soruldu.
- **Harf adı Latin harfiyle yazılmadı;** açılabilen MEB/Diyanet sayfasında liste bulunamadı. Adı hocanın sesi verecek.
- **Günlük sınır önerisi: 4 yeni okuma kelimesi.** Benzetim: en yoğun gün 7-8'den 4'e iner, toplam süre en çok 4 gün uzar.

### Kalan
- Onaylı paket gelince: `node scripts/check-mufredat.mjs <paket.json>` ve `list-tecvid.mjs`.
- 112 harf ve hece sesinin tamamı eksik; hocanın eldeki kayıtları bu oturuma ulaşmadı.
- Kelime zamanlarının doğru kesildiği kulakla denetlenmedi (05).

### Not (P'ye öneri)
- **Depoya bir Kur'an kelimesi girdi:** `95cc748` commit'inde `scripts/lib/okuma.mjs`'in bir açıklama satırında Türkiye
  yazımlı tek kelime (81:17:1) vardı. Son hâlinden silindi, dal geçmişinde duruyor. Dal birleştirilirse varsayılan dala da
  girer; tek commit'e sıkıştırılarak (squash) birleştirilirse girmez. Uzaktaki dalın geçmişi için karar kullanıcınındır.
- Haftada 4 gün ve %90 doğrulukta birikim yeni konuyu çok sık durduruyor (38-117 gün); süre en az 10 ay. 05'ten sonra gerçek
  veriyle bakılmalı.
- Ders başlıkları ve ölçme soruları `lessons` alanındadır; motor bu alanı bilmez, 05-06'da ekrana bağlanacak.
- 06: cezim dersinden itibaren kalkale harfleri geçer; "kâriyi taklit et" notu gerekir.
- `OTURUMLAR.md` varsayılan dalda da değişmiş; birleştirmede çakışır.
