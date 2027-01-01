# Günlük Kur'an

Tek kullanıcılı, Türkçe bir PWA: Kur'an okuma, dinleme ve (geliştirilmekte olan
"Öğren" bölümüyle) okumayı ve anlamayı öğrenme. Teknik ayrıntılar: `README.md`.

## Bu dosya nasıl okunur
Talimatlar tavsiyedir; daha uygun bir yol görürsen gerekçesiyle öner. İstisnası
aşağıdaki sert sınırlardır.

## Sert sınırlar
- **Doğruluk her şeyden önce gelir.** Ayet, kelime anlamı, tecvid ya da okuma kuralı
  hafızadan yazılmaz; `docs/OTURUM-PLANLARI.md` "Doğruluk kapısı" tablosundaki
  kaynaktan alınır ve kaynağı kaydedilir. Kaynaklar çelişiyorsa içerik yayımlanmaz.
- Kur'an için yapay ses kullanılmaz.
- Depo **herkese açık**: kişisel bilgi, kullanıcı ilerlemesi/yedeği, hoca ses kaydı,
  ders kitabı sayfası, API anahtarı ve `.env` commit edilmez.
- **Diyanet yazımlı metin** (açık kopyası, üretilen paket ve ekran görüntüleri dahil) depoya, dala,
  teste ve siteye konmaz; kişisel paket olarak yalnızca telefona yüklenir. Yöntem ve doğrulama:
  `docs/TURKIYE-YAZIMI.md`. Kaynak ve lisans kararları: `docs/KAYNAKLAR.md`.
- quran.com verisinin depodaki hâli bilinen bir izin sorunudur (E1 işi). Yeni quran.com
  verisi eklenmez.
- Ücretli adım, kalıcı silme ve depo geçmişini değiştirme: kullanıcının açık onayı gerekir.
- Kullanıcının tarayıcısındaki kayıtlar (`quran-app:` ile başlayan localStorage
  anahtarları) hiçbir sürümde kaybolmaz ve biçimi habersiz değişmez.

## Teknoloji ve komutlar
React 19, Vite 8, Tailwind 4, vite-plugin-pwa; JavaScript. Kod ve commit İngilizce olabilir,
arayüz ve kullanıcıyla iletişim Türkçe.
- `npm ci` · `npm run dev` · `npm run lint` · `npm run build`
- **Kontrol: `npm run check`** (lint + birim testleri + derleme + tarayıcı testleri; ~15 sn).
  Kural kelimeleri gerçek paketle `node scripts/check-rules.mjs --butun` ile denetlenir. Onaylı metin paketi gelince
  yeniden üretilecekler: `docs/OGRENME-MOTORU.md` → Sure okuma ekranı.
  Parçaları: `npm test` (`tests/unit`), `npm run test:e2e` (`tests/e2e`). Dış ses adresleri testte
  taklit edilir; beklenmeyen dış istek testi düşürür.
- Kalıcı kayıtlar `quran-app:` önekiyle yazılır; o zaman yedeğe kendiliğinden girer
  (`src/lib/backup.js`).
- Öğren bölümünün içerik ve kayıt biçimi `docs/OGRENME-MOTORU.md`'dedir; öge kimlikleri yayımlandıktan
  sonra değişmez. Sayılar yalnızca `src/lib/learn/settings.js`'te değişir. Hoca ve kullanıcı sesi yalnızca cihazda
  (IndexedDB) durur; testte yalnızca ton ya da gürültü kullanılır.

## Yayın
- Varsayılan dal `claude/quran-reading-pwa-1lijrl`. Bu dala her push, kontrol
  geçerse siteyi yayınlar. Önceki sürüme dönüş: `docs/YAYIN.md`.
- **Uygulama oturumu bu dala push etmez.** İşini kendi dalına iter ve P oturumuna bildirir;
  P oturumu kanıtları ve bağımsız incelemeyi kontrol edip birleştirir.
- Kullanıcı, testleri geçen işlerin ayrıca sorulmadan yayımlanmasını onayladı (2026-12-28).
  Bu onay ücretli, geri alınamayan ya da veri silen adımları kapsamaz.

## Oturum düzeni
Geliştirme numaralı oturumlara bölünür; her oturumun kendi handoff'u vardır.
- **İşbölümü:** kararlar, sıra, handoff yazma ve yayın P (kontrolcü) oturumunda yapılır.
  Uygulama oturumu handoff'u yürütür, Sonuç'u ve OTURUMLAR.md durumunu günceller; yeni
  handoff açmaz, sırayı değiştirmez, önerisini Sonuç → Not'a yazar.
- **Başlangıç** ("sıradaki handoff'tan devam et"): `git status` temiz mi bak →
  `OTURUMLAR.md` → "Sıradaki" `handoff/HANDOFF-NN.md` → yalnızca onun "Okunacaklar"
  listesi. Kısmen işaretli handoff'ta işaretsiz ilk maddeden devam edilir. Taslakla başlanmaz.
- **Sağlamlık kontrolü:** kod değiştiren oturum önce kontrol komutunu çalıştırır; kırık bir
  şey varsa önce o söylenir.
- **Kapsam:** Yapılacaklar, Kapsam dışı ve Bitiş noktası bağlayıcıdır. İş büyürse ya da aynı
  sorunda iki deneme başarısızsa durulur, kalan Sonuç → Kalan'a yazılır.
- **Ara kayıt:** her madde bitince kutu işaretlenir, oturum dalına commit + push.
- **Bir oturum = bir `claude/NN-...` dalı.** Bitmeden önce diff, handoff'a göre yeni bağlamda
  bağımsız incelenir ve `/code-review` çalıştırılır.
- **Bitiş:** her madde kanıtla (komut çıktısı, ekran görüntüsü) doğrulanır. Kalıcı bilgi
  CLAUDE.md'ye ya da `docs/`'a yazılır.
- **Planlama:** yalnızca sıradaki iki handoff ayrıntılıdır.

## Öğrenme notları
Kullanıcı kod yazmıyor, okuyup anlamayı hedefliyor. Önemli değişiklikten sonra 2-3 cümleyle ne
yapıldığını ve nedenini yaz; yeni kavramı tek cümleyle tanımla.
