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
- [ ] Hoca için tek sayfalık kontrol listesi ve 112 seslik okuma listesi (yazdırılabilir, sade Türkçe)

## Kapsam dışı
- Ders ekranı, ses kesme, anlam dersleri

## Bitiş noktası
- [ ] `docs/OTURUM-PLANLARI.md` 4. oturumun "Bitti sayılması için" listesindeki her madde kanıtıyla sağlanmış
- [ ] Bağımsız inceleme her kuralı kaynağındaki sayfadan yeniden okumuş; uyuşmayan 0

## Sonuç
*(oturum sonunda doldurulur)*
