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
- [ ] Geri dönüş yolu: Actions'tan seçilen eski bir commit'i yayımlama (workflow_dispatch girdisi) ya da daha basit eşdeğeri; adımları `docs/YAYIN.md`'de. Eski commit'te test betiği olmayabileceğini hesaba kat
- [x] Ayarlar'a "Yedekle" ve "Geri yükle": `quran-app:` ile başlayan bütün anahtarlar, biçim sürümü ve tarih içeren tek JSON dosyası. Geri yüklemeden önce özet göster ve onay iste; bozuk, yabancı ya da daha yeni sürüm dosyada mevcut kayıtlara dokunma; yazma yarıda başarısız olursa eskisine dön
- [x] Yeni anahtarlar yedeğe kendiliğinden girsin (öğrenme ilerlemesi sonradan eklenecek)
- [x] Kalıcı saklama isteği (`navigator.storage.persist`) ve uzun süredir yedek alınmadıysa Ayarlar'da sakin bir hatırlatma. Ana ekranda yeni öge yok
- [x] `CLAUDE.md` komutlar bölümü ve README güncel

## Kapsam dışı
- Öğrenme ekranları, Arapça metin ya da `public/data` değişikliği, görsel yenileme, TypeScript'e geçiş
- `scripts/verify-data.mjs`'nin dış API sorgularını her yayında çalıştırmak
- Varsayılan dala push

## Bitiş noktası
- [ ] `npm run check` temiz bir kopyada (`npm ci` sonrası) geçiyor; süre yazılı
- [ ] GitHub'da kontrol işi dalda yeşil
- [ ] Bilerek bozulan geçici dalda (`claude/01-deneme-kirik`) kontrol kırmızı ve yayın işi başlamamış; yayın işinin kontrole bağlı olduğu workflow'da görülüyor. Deneme dalı sonra silinir
- [ ] Dolu kayıtlarla alınan yedek boş tarayıcı profiline yüklenince bütün anahtarlar birebir aynı (otomatik test)
- [ ] Bozuk, yabancı ve yeni sürüm dosyalarda mevcut kayıtlar değişmiyor (otomatik test)
- [ ] Önce/sonra görüntülerinde Ayarlar dışında görünür fark yok
- [ ] Geri dönüş yolu yazılı ve varsayılan dala dokunmadan denenebilen kısmı denenmiş; canlı denemeyi P oturumu yapar
- [ ] Bağımsız inceleme ve `/code-review` yapılmış; doğruluğu etkileyen açık bulgu yok

## Senin test adımların
1. Ayarlar'ı aç → "Yedekle"ye dokun → bir dosya iner.
2. Serine, favorilerine ve yer işaretlerine bak → hepsi yerinde.

## Sonuç
*(oturum sonunda doldurulur)*
- Biten:
- Kalan / sonraki oturuma:
- Önemli dosyalar:
- Kalıcı bilgi:
- Not:
