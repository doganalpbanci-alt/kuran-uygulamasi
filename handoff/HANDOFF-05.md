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

## Yapılacaklar
- [ ] 1. basamak müfredatı derslerde: harf tanıtımı (üç yazılış, çıkış yeri, özellik), harekeler, hece, kelime; ders başlığı ve açıklaması
- [ ] Günlük yeni okuma kelimesi sınırı
- [ ] Ses varken dinle-seç: harfi ya da heceyi duy, yazılışını seç; karışanlar (`mixes`) seçeneklerde. Ses yokken görsel soru
- [ ] Görsel soruda sorulan biçim ile doğru seçenek aynı görünmez (ör. elif: yalın hâli sorulup yalın hâli seçtirilmez)
- [ ] Okuma adımının yanıtları okumaya uygun: "Okuyamadım / Zorlandım / Okudum"; motorun derece anlamı değişmez
- [ ] Hoca kaydını yükleme, otomatik bölme, satır satır dinleyip onaylama, elle düzeltme, silme (Ayarlar → Öğren sesleri)
- [ ] Kendini kaydet: harf, hece ve kelimede kendi sesini hoca ya da kâriyle art arda dinleme; kayıt telefonda kalır, silinebilir
- [ ] "Hocaya gönder": kaydı telefonun paylaş menüsüyle verme; hocanın "tekrar çalış" notunu işaretleyince o öge yeniden sorulur
- [ ] Kâri kaydındaki kelime zamanları: 1. basamak kelimelerinin başı ve sonu ses enerjisiyle denetlenir, şüpheliler listelenir

## Kapsam dışı
- Kural ekranları, 2. ve 3. basamak (06-07); anlam; "Öğren"in varsayılan açılması; Diyanet metni ve Cloudflare işi (P)

## Bitiş noktası
- [ ] `npm run check` geçiyor; eski ilerleme kaydı ve eski yedek yeni sürümde kayıpsız açılıyor
- [ ] 28 harfin bütün yazılışları doğru birleşiyor (açık ve koyu görüntülerle, tek tek bakılmış)
- [ ] Ton sesleriyle üretilmiş 28 satırlık kayıt doğru bölünüyor: 112 sesin 112'si doğru harfle eşleşiyor. Eksik, fazla ya da
      birleşik sesli bozuk kayıtlarda yanlış eşleşme 0 (satır eksik kalır)
- [ ] Onaylanmamış ses derste hiç çalmıyor; ses dosyası yokken bütün dersler bitirilebiliyor
- [ ] Ses ve kayıtların hiçbir ağ isteğine girmediği testle gösterilmiş
- [ ] Yeni kelime sınırı ve 15 dakika sınırı 60 günlük benzetimde aşılmıyor
- [ ] Mikrofon izni verilmediğinde ve paylaşma desteklenmediğinde ders sürüyor
- [ ] Bağımsız inceleme ve `/code-review` yapılmış

## Senin test adımların
1. Ayarlar'dan "Öğren"i aç, derse başla → harfin üç yazılışını ve sesin nereden çıktığını görürsün.
2. Hoca kaydı gelince Ayarlar → Öğren sesleri → dosyayı seç → her satırda duyduğun numarayı onayla → derste ses çalar.
3. Bir hecede "Kendini kaydet"e bas → önce hocanın, sonra senin sesin çalar.

## Sonuç
*(oturum sonunda Code doldurur)*
