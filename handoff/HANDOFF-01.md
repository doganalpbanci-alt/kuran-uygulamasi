# HANDOFF-01 — Test ve yedekleme

**Dal:** `claude/01-test-yedek` (`claude/00-oturum-duzeni` dalından açılır) · **Riskli adım:** deploy (yayını P oturumu yapar)

## Amaç
Mevcut uygulamayı bozmadan geliştirebilmek: tek komutluk kontrol, testler geçmeden yayın yapmayan
düzen, kayıtları kaybetmeyen yedekleme.

## Okunacaklar
- `CLAUDE.md`
- `docs/OTURUM-PLANLARI.md` → "Her oturumda geçerli kurallar" ve "1. Test ve yedekleme"
- `README.md` → "Veri mimarisi", "İşaretlenenler, yer işaretleri ve erişilebilirlik", "Ayet-ses senkronu", "Offline kullanım", "GitHub Pages"
- `.github/workflows/deploy.yml`, `src/lib/storage.js` ve onu kullanan `src/lib/*.js`, `src/components/SettingsScreen.jsx`

## Yapılacaklar
- [x] Başlangıç durumu: `npm ci`, lint ve build geçiyor mu; ana ekran, sure okuma (3 sekme), ayarlar, yer işaretleri ve günlük okumaların telefon boyutunda "önce" görüntüleri
- [x] `npm run check`: lint + birim testleri + build + tarayıcı testleri tek komutta. Araçları sen seç (öneri: Vitest ve Playwright); tarayıcı testleri derlenmiş sürümü `BASE_PATH=/kuran-uygulamasi/` altında açsın
- [x] Tarayıcı testleri: ana ekran ve arama, sure açma ve sekmeler, Arapça metnin göründüğü, kâri sesinin doğru adresle başlatıldığı ve ayetin ilerlediği (dış ses adresleri testte taklit edilir), favori, yer işareti, okundu/seri, ayarların kalıcılığı
- [x] Kayıt mantığının birim testleri (seri, tarih, ilerleme, yer işareti, favori, ayar)
- [x] CI: kontrol her dalda çalışır; yayın yalnızca varsayılan dalda ve kontrol geçince olur
- [x] Geri dönüş yolu: Actions'tan seçilen eski bir commit'i yayımlama (workflow_dispatch girdisi) ya da daha basit eşdeğeri; adımları `docs/YAYIN.md`'de. Eski commit'te test betiği olmayabileceğini hesaba kat
- [x] Ayarlar'a "Yedekle" ve "Geri yükle": `quran-app:` ile başlayan bütün anahtarlar, biçim sürümü ve tarih içeren tek JSON dosyası. Geri yüklemeden önce özet göster ve onay iste; bozuk, yabancı ya da daha yeni sürüm dosyada mevcut kayıtlara dokunma; yazma yarıda başarısız olursa eskisine dön
- [x] Yeni anahtarlar yedeğe kendiliğinden girsin (öğrenme ilerlemesi sonradan eklenecek)
- [x] Kalıcı saklama isteği (`navigator.storage.persist`) ve uzun süredir yedek alınmadıysa Ayarlar'da sakin bir hatırlatma. Ana ekranda yeni öge yok
- [x] `CLAUDE.md` komutlar bölümü ve README güncel

## Kapsam dışı
- Öğrenme ekranları, Arapça metin ya da `public/data` değişikliği, görsel yenileme, TypeScript'e geçiş
- `scripts/verify-data.mjs`'nin dış API sorgularını her yayında çalıştırmak
- Varsayılan dala push

## Bitiş noktası
- [x] `npm run check` temiz bir kopyada (`npm ci` sonrası) geçiyor; süre yazılı
- [x] GitHub'da kontrol işi dalda yeşil
- [x] Bilerek bozulan geçici dalda (`claude/01-deneme-kirik`) kontrol kırmızı ve yayın işi başlamamış; yayın işinin kontrole bağlı olduğu workflow'da görülüyor. Deneme dalının silinmesi `OTURUMLAR.md` → Ara işler'e taşındı
- [x] Dolu kayıtlarla alınan yedek boş tarayıcı profiline yüklenince bütün anahtarlar birebir aynı (otomatik test)
- [x] Bozuk, yabancı ve yeni sürüm dosyalarda mevcut kayıtlar değişmiyor (otomatik test)
- [x] Önce/sonra görüntülerinde Ayarlar dışında görünür fark yok
- [x] Geri dönüş yolu yazılı ve varsayılan dala dokunmadan denenebilen kısmı denenmiş; canlı denemeyi P oturumu yapar
- [x] Bağımsız inceleme ve `/code-review` yapılmış; doğruluğu etkileyen açık bulgu yok

## Senin test adımların
1. Ayarlar'ı aç → "Yedekle"ye dokun → bir dosya iner.
2. Serine, favorilerine ve yer işaretlerine bak → hepsi yerinde.

## Sonuç
*(2026-12-28)*
- **Biten:** Yapılacaklar'ın tamamı. Kanıtlar:
  - `npm run check`, temiz kopyada `npm ci` dahil 16 sn; CI'da yaklaşık 40 sn.
  - Kırık deneme dalı: [Kontrol kırmızı, Yayın atlandı](https://github.com/doganalpbanci-alt/kuran-uygulamasi/actions/runs/52286257036)
    (favori kaydı bilerek bozuldu, birim testi yakaladı). Yayın varsayılan olmayan dalda zaten
    atlandığı için kapının asıl kanıtı workflow'daki `needs: check` satırıdır.
  - Geri dönüş, yayımlamadan denendi: [`22dae52` bulundu ve derlendi](https://github.com/doganalpbanci-alt/kuran-uygulamasi/actions/runs/52285711737),
    [varsayılan dalda olmayan commit reddedildi](https://github.com/doganalpbanci-alt/kuran-uygulamasi/actions/runs/52286052755).
  - Önce/sonra: 7 ekran, açık ve koyu tema. Ayarlar dışındaki 12 görüntü bayt bayt aynı.
    Görüntüler depoya konmadı.
  - Bağımsız inceleme ve `/code-review`: bulunan 6 hata düzeltildi (en önemlileri: geri dönüşün
    hiç çalışmaması, başarısız geri yüklemenin kayıtları silebilmesi).
- **Kalan / sonraki oturuma:** Uzaktaki `claude/01-deneme-kirik` dalı silinemedi
  (GitHub vekili 403 verdi); deneme tamam, yalnızca dalın silinmesi kaldı. Silinince o bitiş
  maddesi işaretlenir, `OTURUMLAR.md`'de 01 "bitti" yapılır. Dal **birleştirilmemeli**: bilerek
  bozuk kod içerir. Birleştirme, yayın ve canlı geri dönüş
  denemesi P oturumunda (`docs/YAYIN.md`).
- **Önemli dosyalar:** `src/lib/backup.js`, `src/components/BackupSection.jsx`,
  `.github/workflows/deploy.yml`, `tests/`, `playwright.config.js`, `vitest.config.js`, `docs/YAYIN.md`
- **Kalıcı bilgi:** `CLAUDE.md` (komutlar, yayın), `README.md` → "Yedekleme", `docs/YAYIN.md`
- **Kararlar:**
  - Vitest + Playwright: Vite ile aynı ayarı kullanıyor, gerçek tarayıcıda gerçek derlemeyi sınıyor.
  - Değerler ham metin + SHA-256 toplamı: birebir geri gelir, bozulan dosya kesin yakalanır.
  - Yedekte olmayan kayıt silinmez: eski yedek yeni bir bölümün ilerlemesini götürmesin.
  - CI Node 20'den 22'ye geçti: Vitest 5 bunu gerektiriyor.
- **Not:**
  - Eskiden kalan hata, kapsam dışı olduğu için dokunulmadı: "kaldığı ayetten devam" çalışmıyor.
    `ArabicReader` `verseIndex` kaydediyor, `saveProgress` (`src/lib/progress.js`) bu alanı atıyor.
  - Tarayıcı, indirmenin iptal edildiğini bildirmez; o durumda da "Son yedek" bugünü gösterir.
    Metin bu yüzden dosyanın indiğini kontrol etmeyi söylüyor.
  - Gerçek telefonda denenmedi; özellikle iPhone'da ana ekrana eklenmiş uygulamada indirme bakılmalı.
  - `npm audit` geliştirme bağımlılıklarında uyarı gösteriyor (iş başlamadan da vardı);
    yayımlanan bağımlılıklarda uyarı yok (`--omit=dev`: 0).
