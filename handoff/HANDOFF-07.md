# HANDOFF-07 — İlk sureleri okumak

**Dal:** `claude/07-ilk-sureler` · **Riskli adım:** yok (yayını P yapar)

## Amaç
Müfredatın 3. basamağı (23-35. dersler) çalışır; kullanıcı Fâtiha ve Fîl–Nâs'ı (105-114) kârinin arkasından, sonra kendi başına okur.

## Okunacaklar
- `docs/OGRENME-MOTORU.md`; `docs/MUFREDAT.md` → Dersler 23-35, Kaynakların ayrıldığı yerler, Hocaya sorulacaklar, Sesler, Denetim
- `docs/ILK-11-SURE-TECVID.md`; `docs/OTURUM-PLANLARI.md` → "7. İlk sureleri okumak"; `handoff/HANDOFF-06.md` → Sonuç
- `src/lib/learn/*`, `src/components/Learn*.jsx`, `MarkedWord.jsx`, `RecordDialog.jsx`, `src/data/mufredat.json`, `scripts/check-rules.mjs`, `check-word-audio.mjs`

## P kararları
- **Kural metni** yalnızca `mufredat.json`'dan, tecvid yerleri yalnızca `ILK-11-SURE-TECVID.md`'yi üreten hesaptan gelir. Yeni kural,
  açıklama, ipucu ya da anlam yazılmaz. ⚑ derslerde "hoca kontrolü bekliyor" notu görünür.
- **Örnek sayısı:** 2. ve 3. basamağın kurallarında örnek, bulunabildiği yerde yaklaşık 40'a çıkarılır; böylece soruda daha önce sorulmuş kelime
  seyrekleşir. Kur'an'da o kadar örneği olmayan kuralda ne varsa o kullanılır ve sayısı yazılır; eşik için uydurma yapılmaz. Mevcut öge
  kimlikleri ve örnek sırası değişmez, yeniler sona eklenir.
- **Sure ekranı** yalnızca onaylı metin paketiyle açılır; paket yoksa kapalıdır ve nedeni yazar. Taslak paket yalnızca yerelde kullanılır.
- **Ses:** uygulamada bulunan kâri kayıtları ve zamanları kullanılır; yeni veri indirilip depoya konmaz. Yavaşlatma çalma hızıyla yapılır, perde
  değişmez. Kelime zamanı denetimden geçmeyen yerde kelime takibi yapılmaz, ayet bütün çalar.
- **Tecvid yerleri** kelimede işaretlenir ve "kârinin okuyuşunu dinle, aynısını yap" denir. Kural adı sorulmaz ve ezberletilmez (10. oturum).
- **Durmak:** ayet sonunda durularak, içinde geçilerek okunur. Durunca değişen okunuş yalnızca `kural-vakf` ile hesaplanabiliyorsa
  gösterilir; değilse uygulama susar ve kâriyi dinletir.
- **Sıra:** dinle → kâriyle birlikte → yavaşlatmadan → kendi başına. Öğrenci istediği basamağa dönebilir; ses kendiliğinden başlamaz.
- **İlk ve son kayıt:** her ayette ilk kayıt saklanır, son kayıt yenisiyle değişir. Yalnızca telefonda kalır, yedeğe girmez; ekranda bu yazar.
- "Deneme" etiketi ve varsayılan kapalı oluşu sürer. `openStage` 3'e çıkar. Birikim eşiği 3 derstir (P değiştirdi), dokunulmaz.

## Yapılacaklar
- [x] Örnekleri çoğalt (2. ve 3. basamak); kelime ve ses denetimini yenilerde de çalıştır
- [x] 3. basamağın 13 dersi: tanıtım, soru, heceleme. Yanıtı hesaplanabilen derslerde otomatik denetim (takının lâmı, Allah lafzı, zamir,
      durak işaretinin türü gibi), ötekilerde kendini değerlendirme. İki kelimeye yayılan kurallarda komşu kelime de gösterilir
- [x] Hece ve ra hesabını 3. basamağa genişlet (okunmayan elif, takı, tenvinden geçiş, durunca okunuş); emin olmadığında null
- [x] Sure okuma ekranı: 11 sure, yukarıdaki sıra, hız basamakları, tecvid yerleri, kelimeye dokununca hangi derste öğrenildiği
- [x] Ayet kaydı: ilk ve son kayıt yan yana; "hocaya gönder" burada da çalışır
- [x] Hoca için hazırlık sayfası: hangi sure, hangi ayet, neye bakılacak (tecvid listesinden üretilir; PDF `docs/hoca/`)
- [x] Haftada 4 gün, %90 ve %85 doğrulukla üç basamağın benzetimi: süre ve tekrar sorulan kelime sayısı

İş büyürse temiz bir noktada dur ve kalanı yaz; öncelik sırası listedeki gibidir.

## Kapsam dışı
- Anlam (08), tecvid adları ve kural soruları (10), 11 sure dışındaki sureler, "Öğren"in varsayılan açılması

## Bitiş noktası
- [x] `npm run check` geçiyor; 06 sürümündeki ilerleme ve yedek kayıpsız açılıyor
- [x] 28 kuralın her birinde örnek sayısı yazılı; taslak paketle hepsi ekranda açılıyor (gizlenen 0)
- [x] Heceleme ve otomatik yanıtlar, kodu görmeyen bir alt ajanın kendi hesabıyla karşılaştırılmış: uyuşmayan 0
- [x] 11 surenin her kelimesi dersiyle bağlantılı; bağlantısız kelime 0
- [x] `ILK-11-SURE-TECVID.md`'deki her yer ekranda işaretli ve sesli; işaretsiz kalan 0, listede olmayan fazla işaret 0
- [x] Kelime takibi 11 surede ses ile karşılaştırılmış; uyuşmayan kelimede takip kapalı ve listesi yazılı
- [x] İlk ve son kayıt yan yana dinleniyor; yeniden açılınca duruyor; ağa çıkmıyor (test)
- [x] Paket yokken 3. basamak ve sure ekranı kapalı, ders yine tamamlanıyor
- [x] 13 kural ve sure ekranına açık ve koyu temada, telefon boyutunda bakılmış
- [x] Bağımsız inceleme ve `/code-review` yapılmış

## Senin test adımların
Onaylı Türkiye yazımı paketi gelince: Fâtiha'yı aç, evdeki mushafla yan yana koy → yazı aynı mı, dinlerken işaretlenen kelime okunan kelime mi bak.

## Sonuç
Müfredatın 3. basamağı (23-35. dersler) ve "İlk sureler" ekranı açıldı. Öğrenci 11 sureyi ayet ayet dinliyor, kâriyle yavaş, sonra
onun hızında okuyor, en son kendi okuyup kaydediyor. Tecvid yerleri renkli; kelimeye dokununca sesi ve dersleri açılıyor.

**P'nin karar vermesi gereken: %85 doğrulukta 3. basamak bitmiyor.** Haftada 4 gün, 24 sanal öğrenci, en çok 1100 gün; ortanca (en az-en çok):

| Doğruluk | Ayar | 2. basamak | 3. basamak | Üçünün bitişi | Birikimin durdurduğu ders | Yeniden sorulan kelime |
|---|---|---|---|---|---|---|
| %90 | bugünkü (eşik 3) | 106. gün | 188. gün | 293 (265-312) | %0 (0-2) | 2 (1-23) |
| %85 | bugünkü (eşik 3) | 120. gün | 256. gün | **24 öğrencinin hiçbiri bitiremedi** | %70 (63-74) | 5 (0-66) |
| %85 | eşik 4 ders | 120. gün | 256. gün | 466 (403-533) | %3 (0-12) | 8 (1-37) |
| %85 | kural tekrarında 5 yerine 3 soru | 120. gün | 316. gün | 545 (482-645) | %0 (0-1) | 11 (1-34) |

Neden: 28 kuralın tekrarı birikiyor; beş sorudan biri yanlışsa kural ertesi gün yine geliyor. Öneri: `backlogLessons` 3 → 4. P kararı
gereği ayara dokunulmadı. Kural sorusu gerçekte 20 sn sürerse eşik 4 de yetmiyor (24'te 0); ilk kullanımda süre ölçülmeli.

**Kararlar**
- **Örnekler 20 → 40** (`scripts/extend-mufredat.mjs`); dört seyrek kuralda az: yuvarlak te 32, tenvinden geçiş 15, üç nokta 15, hurûf-ı mukattaa 12.
- **Otomatik denetim 7 derste:** lâm okunmaz, Allah lafzı, zamir, med/kasr, durmak, iki durak dersi. "Lâm okunmaz" ve "geçmek" derslerinde yanıt
  hep aynı olurdu; önceki dersin 14'er yeni kelimesi araya karıştı, başlık da yanıttan önce kısaltılıyor. "Lâm okunur" dersi okumayla soruluyor.
- **Okunmayan elifle başlayan kelime öncekiyle, tenvinden geçiş sonrakiyle** gösterilip dinletiliyor.
- **Sure ekranında hece yok:** geçişlerde ses değişiyor, hesap bunu bilmiyor. Durma dersinde de hece gösterilmiyor.
- **Sure ekranı basamak beklemiyor;** paket varsa açık. Besmele ayrı ayet olarak konmadı (1:1 dışında).
- **Takip kelime kelime kapanıyor,** ayet her durumda bütün çalıyor. Güvenilir kesimi olmayan yerde ayetin tamamı çalıyor ve yazıyor.

**Emin olunamayan (susulan):** 1278 müfredat kelimesinden 27'si hecelenmiyor: 16 hurûf-ı mukattaa, 9 üç nokta, 1:1:3, 8:32:3. Bütün
Kur'an'da 87260 kelime ve bölümde susulmayanların hepsi Medine yazımıyla aynı (açıklanmış 10 ayet dışında).

**Kelime takibi kapalı:** varsayılan kâride 230 kelimeden 29'u; kâri tablosu ve adresler `docs/MUFREDAT.md` → Sesler, tam liste `src/data/sure-ses.json`.
Denetim makineyledir, kulakla dinlenmedi.

**İncelemeler:** kodu görmeyen ajan kendi hesabıyla 1205 söz, 536 yanıt, 150 tecvid yerini karşılaştırdı: uyuşmayan 0. Bulduğu tek hata
(109:4:2'ye bağlanan "uzatan elif" dersi) düzeltildi. `/code-review` bulguları giderildi: iki sesin üst üste çalması, basamak değişince kalan
kelime vurgusu, eski tarayıcıda işaretsiz kelimenin görünmemesi, eksik indirme listesi.
Handoff'a göre ikinci bağımsız inceleme, bazı ayet sonu kesimlerinin son sesi kısalttığını buldu (ör. 26:1:1, varsayılan kâride 1,3 sn). Kesimden sonra
kalan sesi ölçen ölçüt eklendi, hepsi yeniden denetlendi: 320 kesim daha kapandı, geriye kalan 0. İlk kaydın iki sekmede ezilebilmesi de kapatıldı.

**Kanıt (Bitiş maddeleri)**
| Madde | Kanıt |
|---|---|
| check; 06 kaydı | 314 birim, 70 tarayıcı testi geçti; `tests/unit/learn-06.test.js` 06 kaydını ve yedeğini üç durumda açıyor |
| 28 kural | Sayılar `docs/MUFREDAT.md` → Dersler; gerçek paketle gizlenen 0, biçimi bozulan 0/1452, ekrana sığmayan 0 |
| Heceleme, yanıt | Kodu görmeyen ajan: uyuşmayan 0; `check-rules.mjs --butun`: uyuşmayan 0 |
| Kelime-ders | 230 kelime, bağlantısız 0 |
| Tecvid yerleri | 150/150 ekranda, fazla 0; 148'inin kendi kesimi var, 110:3:4 ve 111:5:3-4'te ayetin tamamı çalıyor |
| Kelime takibi | 11 sure × 12 kâri denetlendi; kapalılar listede. Zaman bilerek 200 ms kaydırılınca kesimlerin %97-98'i yakalanıyor |
| İlk/son kayıt | `tests/e2e/learn-surahs.spec.js`: yan yana, yeniden açılışta duruyor, ağ isteği 0 |
| Paket yok | `tests/e2e/learn-rules.spec.js` son test |
| Ekranlar | 13 kural ve sure ekranı, 412 px, açık ve koyu temada gözle incelendi |

**Kalan:** yapılacak madde kalmadı. İki başarısız deneme, ücretli adım ya da erişim reddi olmadı.

**Not (P'ye)**
- Onaylı paket gelince yeniden üretilecekler sırasıyla `docs/OGRENME-MOTORU.md` → Sure okuma ekranı'nda. Yapılmazsa `npm run check` düşer.
- Kelime yazılı hoca sayfası: `node scripts/build-hoca-sure.mjs --yazili` → `.cache/hoca/` (depoya girmez).
- **Karar ister:** ayet içinde durak işareti olan kelimede (ör. 110:3:4, 111:4:1) "durmadan geç" cümlesi dersin "durmak daha iyi" bilgisiyle çelişiyordu;
  kararın "ayet içinde geçilir" olduğu için orada uygulama şimdi susuyor.
- Yavaşlatma ve renk iPhone'da (Safari) denenmedi.

**Hocaya sorulacak yeni noktalar:** `docs/MUFREDAT.md` → Hocaya sorulacaklar 10-13; ayrıca `docs/hoca/sure-kontrol.pdf`.

**P kararları (1 Ocak 2027, oturumdan sonra)**
- `backlogLessons` 3 → 4 yapıldı. Kural sorusunun gerçek süresi (`seconds.kural`, 12 sn) kullanım durağında ölçülecek; 20 sn'ye yakınsa ayar yeniden ele alınır.
- Ayet içinde durak işareti taşıyan kelimede uygulama susmayı sürdürür; durak bilgisi yalnızca kendi dersinde verilir.
