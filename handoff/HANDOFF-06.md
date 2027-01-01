# HANDOFF-06 — Okuma kuralları

**Dal:** `claude/06-okuma-kurallari` · **Riskli adım:** yok (yayını P yapar)

## Amaç
Müfredatın 2. basamağı (8-22. dersler: cezimden med işaretine) uygulamada çalışır; kullanıcı harekeli kelimeyi heceleyerek,
sonra bütün olarak okur.

## Okunacaklar
- `docs/OGRENME-MOTORU.md`; `docs/MUFREDAT.md` → Dersler 8-22, Kaynakların ayrıldığı yerler, Sesler, Denetim
- `docs/OGRENME-YONTEMI.md` → yalnızca okuma kuralı ve ölçme ile ilgili bölümler
- `src/lib/learn/*`, `src/components/LearnStep.jsx`, `LearnScreen.jsx`, `LearnText.jsx`, `src/data/mufredat.json`, `scripts/lib/okuma.mjs`

## P kararları
- **Kural metni** yalnızca `mufredat.json`'dan gelir ve kaynağı ekranda yazar. Yeni açıklama, örnek ya da ipucu yazılmaz.
  Hocaya sorulacak (⚑) derslerde "hoca kontrolü bekliyor" notu görünür.
- **Latin harfli okunuş yoktur.** Destek kârinin sesidir.
- **Heceleme** işaretlerden hesaplanır, elle yazılmaz: harekeli harf heceyi başlatır; cezimli harf, şeddenin ilk sesi ve
  uzatma harfi önceki heceye katılır (kaynak: müfredattaki cezim, şedde ve uzatma kuralları). Hesabın emin olamadığı kelime
  hecelenmez, bütün gösterilir. Ekranda bölme renk ya da aralıkla yapılır; harflerin birleşimi ve metin değişmez.
- **Sıra:** öğrenci önce kendi okur, sonra hecelenmiş hâli ve kâri sesini açar. Ses ve cevap kendiliğinden gelmez.
- **Kalkale:** cezimli ق ط ب ج د geçen kelimede "bu sesi kâriden dinleyip aynısını yap" notu çıkar; kural öğretilmez (10. oturum).
- **Ölçme** yalnızca o kuralın dersinde gösterilmemiş kelimelerle yapılır.
- **Ses:** şüpheli kâri kesimi çalmaz (`kelime-ses.json`). 2. basamağın kelimeleri 05'teki yöntemle denetlenir.
- **Metin:** onaylı paket yoksa 2. basamak kapalıdır ve nedeni ekranda yazar. Geliştirme ve görüntü için taslak paket
  yerelde üretilir (`node scripts/build-package.mjs --deneme`), commit edilmez.
- "Deneme" etiketi ve varsayılan kapalı oluşu sürer. `openStage` 2'ye çıkar.

## Yapılacaklar
- [ ] Kural tanıtım ekranı: başlık, açıklama, kaynak, işaretin kelimede vurgulandığı 2-3 örnek, kâri sesi
- [ ] Kural soruları: müfredattaki `ask` sorusu; yanıtı işaretlerden hesaplanabilen derslerde (ör. ra kalın/ince, hangi harf uzuyor) otomatik
      denetim, ötekilerde okuma ve kendini değerlendirme. Hesap emin değilse otomatik soru sorulmaz
- [ ] Heceleme ve hecelenmiş okuma ekranı; kendini kaydet ve hocaya gönder burada da çalışır
- [ ] 2. basamak kelimelerinin kâri kesimlerinin denetimi
- [ ] 15 dersin tamamı açık; basamak geçişi, günlük sınırlar ve birikim kuralları korunur
- [ ] Haftada 4 gün ve %90 doğrulukla benzetim: birikim yeni konuyu ne kadar durduruyor ölç, gerekçeli ayar öner (değiştirmeden)

## Kapsam dışı
- 3. basamak, sure okuma ekranı (07), tecvid adları (10), anlam, "Öğren"in varsayılan açılması

## Bitiş noktası
- [ ] `npm run check` geçiyor; 05 sürümündeki ilerleme ve yedek kayıpsız açılıyor
- [ ] 15 kuralın her birinde en az 20 gerçek kelime var ve taslak paketle hepsi ekranda açılıyor (gizlenen 0)
- [ ] Heceleme: müfredatın 2. basamağındaki bütün kelimeler, yöntemi görmeyen bir alt ajanın kendi yazdığı hesapla karşılaştırılmış,
      uyuşmayan 0; ayrıca elle incelenen 100 kelimede hata 0
- [ ] Otomatik denetlenen her soru türünde yanıt anahtarı ikinci bir hesapla doğrulanmış, yanlış anahtar 0
- [ ] Ölçmede derste gösterilmiş kelime çıkmıyor (test)
- [ ] Şüpheli ses çalmıyor; paket yokken 2. basamak kapalı ve ders yine tamamlanıyor
- [ ] 15 kural ekranına açık ve koyu temada, telefon boyutunda bakılmış
- [ ] Bağımsız inceleme ve `/code-review` yapılmış

## Senin test adımların
Onaylı Türkiye yazımı paketi gelince: üç kural dersini tamamla → açıklamalar hiç bilmeyen birine yetiyor mu söyle.

## Sonuç
*(oturum sonunda Code doldurur)*
