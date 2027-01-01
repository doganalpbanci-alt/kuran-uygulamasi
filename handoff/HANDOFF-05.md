# HANDOFF-05 — Harfler

**Dal:** `claude/05-harfler` · **Riskli adım:** yok (yayını P yapar)

## Amaç
Müfredatın 1. basamağı (7 harf grubu) uygulamada gerçek ders olur. Hocanın ses kaydı telefona yüklenince harf ve heceler
sesli çalışılır; kayıt yokken dersler sessiz sürer. "Deneme" etiketi kalır: gerçek kullanım ses ve onaylı metinle başlar.

## Okunacaklar
- `docs/OGRENME-MOTORU.md`; `docs/MUFREDAT.md` → Harf sırası, Harfler, Dersler 1-7, Sesler, Günlük sınır
- `docs/OGRENME-YONTEMI.md` → yalnızca harf ve dinle-seç ile ilgili bölümler
- `docs/hoca/okuma-listesi.pdf` (kaydın düzeni buna göredir)
- `src/lib/learn/*`, `src/components/LearnScreen.jsx`, `LearnStep.jsx`, `src/lib/packages.js`, `backup.js`, `src/data/mufredat.json`

## P kararları
- **İçerik:** uygulama `mufredat.json`'ın 1. basamağını kullanır; 2. ve 3. basamak kapalı kalır (kural ekranı 06'nın işi).
  `ogren.json`'daki öge kimlikleri ilerlemede kayıtlı olabilir: hiçbir kimlik kaybolmaz ya da anlam değiştirmez, test edilir.
- **Günlük sınır:** günde en çok 4 yeni okuma kelimesi; sayı `settings.js`'te.
- **Hoca sesi telefondan çıkmaz.** Kayıt uygulamada açılır, kesilir, IndexedDB'de saklanır. Depoya, siteye, teste, sohbete ve
  hiçbir sunucuya gitmez. Ekranda bu açıkça yazar.
- **Kaydın düzeni:** tek dosya; her satırda numara, sonra harfin adı, üstün, esre, ötre (satırda 5 ses, 28 satır, aralarda
  yaklaşık 2 saniye). Sessizlikten otomatik bölünür. Satırda 5 ses bulunamazsa tahmin yürütülmez: satır "eksik" kalır,
  kullanıcı sınırları elle düzeltir ya da o satırı ayrı dosyayla yükler.
- **Onay:** kullanıcı Arapça bilmiyor, ama satır numarasını duyar. Her satırda numara çalınır ve "Duyduğun numara 7 mi?" diye
  sorulur; dört ses art arda dinletilir. Onaylanmayan satırın sesi derste kullanılmaz. Hocanın aynı ekranda dinleyip
  onaylayabileceği kısa bir yol da olur.
- **Yapay ses yok.** Ses yoksa adım sessizdir ve bunu söyler. Testte kullanılan sesler ton ya da gürültüdür, konuşma değildir.
- **Harf adı ve hece okunuşu Latin harfiyle yazılmaz;** kaynağı bulunmadı, sesi hoca verir. Çıkış yeri ve özellik
  `mufredat.json` → `letters`'tan, kaynağıyla gösterilir.
- **Yedek:** yedek dosyasına ses girmez; yeni cihazda sesin eksik olduğu söylenir ve dosya yeniden istenir. Kesim sınırları ve
  onaylar yedeğe girer, aynı dosya yüklenince geri gelir.

- **Ek kararlar (01.01.2027):** derste yalnızca hoca onaylı satır çalar, kullanıcının numara onayı ön elemedir. Uzaktaki hoca
  için "Hocaya dinlet" dosyası ve toplu onay. Eski yedek hocanın reddini kaldırmaz. Ra cümlesi kalır.

## Yapılacaklar
- [x] 1. basamak müfredatı derslerde: harf tanıtımı (üç yazılış, çıkış yeri, özellik), harekeler, hece, kelime; ders başlığı ve açıklaması
- [x] Günlük yeni okuma kelimesi sınırı
- [x] Ses varken dinle-seç: harfi ya da heceyi duy, yazılışını seç; karışanlar (`mixes`) seçeneklerde. Ses yokken görsel soru
- [x] Görsel soruda sorulan biçim ile doğru seçenek aynı görünmez (ör. elif: yalın hâli sorulup yalın hâli seçtirilmez)
- [x] Okuma adımının yanıtları okumaya uygun: "Okuyamadım / Zorlandım / Okudum"; motorun derece anlamı değişmez
- [x] Hoca kaydını yükleme, otomatik bölme, satır satır dinleyip onaylama, elle düzeltme, silme (Ayarlar → Öğren sesleri)
- [x] Kendini kaydet: harf, hece ve kelimede kendi sesini hoca ya da kâriyle art arda dinleme; kayıt telefonda kalır, silinebilir
- [x] "Hocaya gönder": kaydı telefonun paylaş menüsüyle verme; hocanın "tekrar çalış" notunu işaretleyince o öge yeniden sorulur
- [x] Kâri kaydındaki kelime zamanları: 1. basamak kelimelerinin başı ve sonu ses enerjisiyle denetlenir, şüpheliler listelenir

## Kapsam dışı
- Kural ekranları, 2. ve 3. basamak (06-07); anlam; "Öğren"in varsayılan açılması; Diyanet metni ve Cloudflare işi (P)

## Bitiş noktası
- [x] `npm run check` geçiyor; eski ilerleme kaydı ve eski yedek yeni sürümde kayıpsız açılıyor
- [x] 28 harfin bütün yazılışları doğru birleşiyor (açık ve koyu görüntülerle, tek tek bakılmış)
- [x] Ton sesleriyle üretilmiş 28 satırlık kayıt doğru bölünüyor: 112 sesin 112'si doğru harfle eşleşiyor. Hoca onayı
      olmayan hiçbir satır derste çalmıyor; eksik, fazla, birleşik ya da sırası karışmış sesli kayıtta da *(P, 01.01.2027)*
- [x] Onaylanmamış ses derste hiç çalmıyor; ses dosyası yokken bütün dersler bitirilebiliyor
- [x] Ses ve kayıtların hiçbir ağ isteğine girmediği testle gösterilmiş
- [x] Yeni kelime sınırı ve 15 dakika sınırı 60 günlük benzetimde aşılmıyor
- [x] Mikrofon izni verilmediğinde ve paylaşma desteklenmediğinde ders sürüyor
- [x] Bağımsız inceleme ve `/code-review` yapılmış

## Senin test adımların
1. Ayarlar'dan "Öğren"i aç, derse başla → harfin üç yazılışını ve sesin nereden çıktığını görürsün.
2. Hoca kaydı gelince Ayarlar → Öğren sesleri → dosyayı seç → her satırda duyduğun numarayı onayla → derste ses çalar.
3. Bir hecede "Kendini kaydet"e bas → önce hocanın, sonra senin sesin çalar.

## Sonuç
**Durum:** bitti, yayımlanmadı (yayını P yapar).

**Kanıt**
| Madde | Kanıt |
|---|---|
| Kontrol, eski kayıt ve yedek | `npm run check`: 216 birim, 53 tarayıcı testi. İlk yayımın 18 kimliği aynı; eski yedek birebir yüklendi ve ders sürdü |
| 28 harfin yazılışı | `scripts/check-glyphs.mjs`: açık ve koyu görüntüler tek tek bakıldı; 168 sorunun hiçbirinde sorulan biçim doğru seçenekle aynı değil |
| Kaydın bölünmesi | Sağlam kayıt 112/112 (eşit/uzun aralık, hızlı, gürültülü, değişken). Bağımsız denetçinin 800 rastgele bozuk kaydında numara onayından sonra yanlış 0; onaydan önceki adaylarda 46 kayıtta yanlış vardı |
| Onaysız ses çalmaz, ses ağa çıkmaz | `tests/e2e/learn-sounds.spec.js`: çalınan parçanın tonu harfle eşleştirildi; bütün istekler yerel, GET ve gövdesiz |
| 60 gün | Günde en çok 4 yeni kelime ve 900 sn; hep doğruda basamağın tamamına ulaşıldı |
| Mikrofon ve paylaşım yokken | Aynı dosyadaki test: ders bitti, kayıt indirilerek verilebildi |
| İnceleme | Bağımsız denetçi kendi kayıtlarıyla sınadı; `/code-review` 13 bulgu. Hoca onayı ekleri ayrıca bağımsız incelendi (5 bulgu). Hepsi giderildi |

**Kararlar**
- Aralar eşitse satırlar yalnızca tam 140 ses ve düzgün aralıkla ayrılır; tek eksik ses sonraki bütün harfleri kaydıracağı için
  uyuşmazlıkta hiçbir satır verilmez, kullanıcı numaranın yerini gösterir.
- Onayda satırın numarasından başka sonraki satırın numarası da dinletilir; kaymış satır böyle yakalanır.
- İçinde iki ses olabilecek parça (uzunluk, duraklama) numara onayından geçemez; "Hocaya dinlet" dosyasına yine girer, çünkü
  onu yalnızca hoca ayırt edebilir. Hocanın reddettiğini kullanıcı açamaz.
- Aynı anda tek gönderim yanıt bekler ve dosyalar numaralıdır; yoksa ilk dosyanın yanıtı hocanın duymadığı satırları onaylardı.
- Ret, dosya ve kesimle birlikte kalıcı tutulur; hoca düzeltilmişini onaylayabilir, yanlış kesim eski yedekle dönmez.
- "Hocaya dinlet" dosyası WAV'dır: telefonlar ek uygulamasız açar; tam liste yaklaşık 10 MB'tır.
- Yeni kayıt yüklenince satırlar yeniden onay bekler; kullanıcı yenisini doğrulayana kadar derste önceki hoca onaylı ses çalar.
- Kâri kelimelerinde enerji ölçütü tek başına ayırt etmedi; kâriler birbirine hizalanarak da denetlendi. 670 kesimin 269'u
  şüpheli, ders onları çalmaz; her kelimenin en az bir güvenilir kâri kesimi var (`docs/MUFREDAT.md` → Sesler).

**Kalan**
1. Bölme eşikleri gerçek konuşmayla denenmedi; hoca kaydı gelince ilk iş budur. Kelime kesimleri de kulakla dinlenmedi.
2. Gerçek telefonda denenecek: m4a yükleme, "Hocaya dinlet" dosyasının WhatsApp'tan gidip karşı telefonda açılması, kilitli/sessiz telefonda ses, mikrofon izni, WhatsApp'a paylaşma.

**Not:** Hocaya "Hocaya dinlet" dosyasıyla birlikte `docs/hoca/okuma-listesi.pdf` de gönderilmelidir.
