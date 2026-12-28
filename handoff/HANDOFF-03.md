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
- [ ] Motor arayüzden bağımsız saf modüllerde; saat dışarıdan verilir (testte sanal gün)
- [ ] İçerik biçimi: öge türleri (harf, hece, kelime okuma, kural, anlam), ön koşullar, kaynak alanı zorunlu; biçimi ve ön koşul döngüsünü denetleyen test
- [ ] Günlük ders: ısınma, yeni, okuma, anlama (3. basamağa kadar süresi okumaya gider), dinleme; ayrıca 3 dakikalık kısa ders ve haftada bir yeni konusuz ölçüm günü
- [ ] "Öğrendim" eşikleri ve basamak geçişi `docs/OGRENME-YONTEMI.md`'deki sayılarla, tek ayar dosyasında
- [ ] Ara verince biriken tekrarı günlere yaymak; birikim iki günlük dersi aşınca yeni konuyu durdurmak
- [ ] Kayıtlar `quran-app:` önekiyle (yedeğe kendiliğinden girer); sürüm numarası, bozuk kayıtta mevcut veriyi koruyan okuma, depolama sınırını aşmayan özet günlük (Ar-Ge tablosundaki soruları yanıtlayacak kadar: karışan ikililer, ders günleri, hatırlama oranı, birikim)
- [ ] Yarıda kapanan dersin aynı adımdan sürmesi; aynı günde ikinci ders ve gece yarısı geçişi
- [ ] Ders ekranı: mevcut görsel dille, telefon öncelikli, tek elle kullanılabilir, en az 44 px dokunma alanı, renk tek başına anlam taşımaz
- [ ] Her derste "Hata bildir": ögenin kimliği ve kısa not kayda, oradan yedeğe girer
- [ ] `docs/OGRENME-MOTORU.md`: içerik biçimi ve kayıt biçimi (04 ve 05 buna göre yazacak)

## Kapsam dışı
- Bütün harfler, kural anlatımı, kelime anlamları, ses kaydı alma, hoca ses paketi
- Ara işler listesindeki yazı tipi ayarı

## Bitiş noktası
- [ ] 60 günlük sanal kullanım (düzenli, atlanan günler, iki haftalık ara, hep yanlış, hep doğru): günlük yük sınırı hiç aşılmıyor, takılı kalan öge yok
- [ ] Yarıda kapatılan ders kaldığı yerden sürüyor (tarayıcı testi)
- [ ] İnternetsizken metin, tekrar ve önceden indirilen sesler çalışıyor; eksik ses açıkça söyleniyor
- [ ] İlerleme yedekten birebir geri geliyor
- [ ] Telefon boyutunda bir ders baştan sona hatasız tamamlanıyor; görüntüler açık ve koyu temada
- [ ] Anahtar kapalıyken mevcut ekranlar aynı (önce/sonra görüntüleri)
- [ ] `npm run check` geçiyor; bağımsız inceleme ve `/code-review` temiz

## Senin test adımların
1. Ayarlar → "Öğren (deneme)" → aç; ana ekranda "Öğren"e dokun, dersi bitir.
2. Ertesi gün yeniden aç → dünkünün tekrarı geliyor.

## Sonuç
*(oturum sonunda doldurulur)*
