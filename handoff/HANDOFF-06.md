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
- [x] Kural tanıtım ekranı: başlık, açıklama, kaynak, işaretin kelimede vurgulandığı 2-3 örnek, kâri sesi
- [x] Kural soruları: müfredattaki `ask` sorusu; yanıtı işaretlerden hesaplanabilen derslerde (ör. ra kalın/ince, hangi harf uzuyor) otomatik
      denetim, ötekilerde okuma ve kendini değerlendirme. Hesap emin değilse otomatik soru sorulmaz
- [x] Heceleme ve hecelenmiş okuma ekranı; kendini kaydet ve hocaya gönder burada da çalışır
- [x] 2. basamak kelimelerinin kâri kesimlerinin denetimi
- [x] 15 dersin tamamı açık; basamak geçişi, günlük sınırlar ve birikim kuralları korunur
- [x] Haftada 4 gün ve %90 doğrulukla benzetim: birikim yeni konuyu ne kadar durduruyor ölç, gerekçeli ayar öner (değiştirmeden)

## Kapsam dışı
- 3. basamak, sure okuma ekranı (07), tecvid adları (10), anlam, "Öğren"in varsayılan açılması

## Bitiş noktası
- [x] `npm run check` geçiyor; 05 sürümündeki ilerleme ve yedek kayıpsız açılıyor
      → 268 birim + 60 tarayıcı testi, lint temiz; 05 koduyla üretilen üç kayıt (20, 70, 110. gün, yarım dersli) yedekten tarayıcıda açıldı, kayıp 0
- [x] 15 kuralın her birinde en az 20 gerçek kelime var ve taslak paketle hepsi ekranda açılıyor (gizlenen 0)
      → her kuralda 20 örnek + 6 okuma; `screenshot-rules.mjs`: gizlenen 0
- [x] Heceleme: müfredatın 2. basamağındaki bütün kelimeler, yöntemi görmeyen bir alt ajanın kendi yazdığı hesapla karşılaştırılmış,
      uyuşmayan 0; ayrıca elle incelenen 100 kelimede hata 0
      → kör karşılaştırma 390 kelime, uyuşmayan 0; rastgele 100 kelime okunarak incelendi, hata 0
- [x] Otomatik denetlenen her soru türünde yanıt anahtarı ikinci bir hesapla doğrulanmış, yanlış anahtar 0
      → 98 soru; kör alt ajanın hesabı ve Medine yazımı, yanlış 0
- [ ] Ölçmede derste gösterilmiş kelime çıkmıyor (test)
      → **kısmen:** tanıtımda gösterilen kelime hiçbir soruda çıkmıyor (test). Ama 17 kelime bitince daha önce sorulmuş
      kelimeler yeniden ölçülüyor; P kararı gerekir (Not, 1. madde)
- [x] Şüpheli ses çalmıyor; paket yokken 2. basamak kapalı ve ders yine tamamlanıyor
      → `learn-audio.test.js`, `learn-rules.spec.js`
- [x] 15 kural ekranına açık ve koyu temada, telefon boyutunda bakılmış
      → tanıtım, soru ve yanıt sonrası; bulunan kusurlar düzeltildi
- [x] Bağımsız inceleme ve `/code-review` yapılmış
      → bulgular aşağıda

## Senin test adımların
Onaylı Türkiye yazımı paketi gelince: üç kural dersini tamamla → açıklamalar hiç bilmeyen birine yetiyor mu söyle.

## Sonuç
Müfredatın 8-22. dersleri açıldı: her kural kaynağıyla ve vurgulu üç örnekle tanıtılıyor, sonra hiç gösterilmemiş kelimelerle
soruluyor. Öğrenci önce kendi okuyor; heceler ve kâri sesi "Kontrol et"ten sonra geliyor.

**Kararlar**
- **Heceler renk geçişi ve alt çizgiyle** gösteriliyor, kelime parçalara bölünmüyor. İlk denenen boyama vav ve ranın kuyruğunu
  kesiyordu; bırakıldı. Şeddeli harf iki heceye de girdiği için altında iki çizgi var.
- **Otomatik soru altı kuralda:** ra, hemze, uzatan elif, vav, ye/çeker, âsar. Yanıtı her kelimede aynı olan kurallarda (yuvarlak te, lâm-elif,
  vav/ye şeklindeki elif) seçenek sormak ölçmezdi; onlar ve ötekiler kendini değerlendirmeyle.
- **Tanıtımdaki üç örnek hiçbir soruda çıkmaz.** Kalan 17 kelime kural öğrenilmeden biterse baştan alınır; aşağıda P'ye soru.
- **1. basamağın okuma kelimesi** de aynı ekranı kullanıyor (önce oku, sonra kontrol et).
- **Ses kapısı sıkılaştı:** kesimi denetlenmemiş kelime de çalmaz. Hiç güvenilir kesimi olmayan 7 kelime, aynı kuralın başka
  kelimesiyle değiştirildi (liste: `docs/MUFREDAT.md` → Sesler). 2. basamak yayımlanmadığı için kimlik sorunu yok.

**Hesabın emin olamadığı kelime:** müfredatın 446 kelimesinde yok. Müfredat dışında susar (ör. 2:237:18, 27:92:2: vavdan sonra okunmayan elif).

**İncelemeler:** yanlış hece, yanlış anahtar, şüpheli ses ya da kayıp ilerleme bulunmadı. Bulunup düzeltilenler: kontrol etmeden
kayıt yapılınca kâri sesi kendiliğinden çalıyordu; "Kontrol et"e çift dokunuş adımı atlıyordu; hata bildirimi kuralın hangi
kelimesi olduğunu yazmıyordu; noktasız yeden sonraki harf seçenekte yanlış biçimde çıkabiliyordu.

**Benzetim** (haftada 4 gün, 24 sanal öğrenci; ortanca, parantezde en az-en çok)

| Doğruluk | Ayar | Birikimin yeni konuyu durdurduğu ders | İki basamağın bitişi |
|---|---|---|---|
| %90 | bugünkü | 0 (0-1), derslerin %0'ı | 188. gün (167-230) |
| %90 | kural sorusu gerçekte 20 sn sürerse | 6 (0-48), %5 | 204 (181-277) |
| %85 | bugünkü | 71 (20-258), %37 | 331 (244-695) |
| %85 | birikim eşiği 3 ders | 0 (0-2), %0 | 256 (232-314) |
| %80 | bugünkü | 299 (268-319), %72 (60 öğrenci) | iki yılda bitmedi |

Öneri (değiştirilmedi): `backlogLessons` 2 → 3; kural sorusunun tahmini süresi (`seconds.kural`, 12 sn) ilk gerçek kullanım
verisiyle ölçülsün, 20 sn'ye yakınsa süre düzeltilip eşik 4 yapılsın. Sanal öğrencinin doğruluğu sabit, gerçek unutmayı taklit etmez.

**Not (P'ye)**
- %90 doğrulukta 15 kuraldan ortanca 1'inde (0-5) kelimeler kural öğrenilmeden bitiyor ve daha önce **sorulmuş** kelimeler yeniden
  ölçülüyor. Tam önlemek için kural başına örnek 20'den yaklaşık 40'a çıkarılabilir; kelime ve ses denetimi betikleri hazır.
- 3. basamakta bazı kurallarda 10-12 örnek var; üçü tanıtımda gösterilince 10 yeni kelime kalmıyor. 07 bunu çözmeli.
- Ayet sonunda durunca değişen okunuş (ör. 12:39:5'te ra) hesapta yok; kelimeler geçerek okunuyor. Sure ekranında (07) gerekir.
- Lâm-elif iki heceye bölününce (ör. 39:12:2) renk sınırı birleşik şeklin içinde yaklaşıktır; harf biçimi ve hece doğrudur.
- Renk geçişi yalnızca Chromium'da sınandı; iPhone'da (Safari) bir kez bakılmalı.

**Hocaya sorulacak yeni nokta:** yok. Hemze ve med işareti derslerinde "hoca kontrolü bekliyor" notu duruyor.
