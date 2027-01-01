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
- [ ] Örnekleri çoğalt (2. ve 3. basamak); kelime ve ses denetimini yenilerde de çalıştır
- [ ] 3. basamağın 13 dersi: tanıtım, soru, heceleme. Yanıtı hesaplanabilen derslerde otomatik denetim (takının lâmı, Allah lafzı, zamir,
      durak işaretinin türü gibi), ötekilerde kendini değerlendirme. İki kelimeye yayılan kurallarda komşu kelime de gösterilir
- [ ] Hece ve ra hesabını 3. basamağa genişlet (okunmayan elif, takı, tenvinden geçiş, durunca okunuş); emin olmadığında null
- [ ] Sure okuma ekranı: 11 sure, yukarıdaki sıra, hız basamakları, tecvid yerleri, kelimeye dokununca hangi derste öğrenildiği
- [ ] Ayet kaydı: ilk ve son kayıt yan yana; "hocaya gönder" burada da çalışır
- [ ] Hoca için hazırlık sayfası: hangi sure, hangi ayet, neye bakılacak (tecvid listesinden üretilir; PDF `docs/hoca/`)
- [ ] Haftada 4 gün, %90 ve %85 doğrulukla üç basamağın benzetimi: süre ve tekrar sorulan kelime sayısı

İş büyürse temiz bir noktada dur ve kalanı yaz; öncelik sırası listedeki gibidir.

## Kapsam dışı
- Anlam (08), tecvid adları ve kural soruları (10), 11 sure dışındaki sureler, "Öğren"in varsayılan açılması

## Bitiş noktası
- [ ] `npm run check` geçiyor; 06 sürümündeki ilerleme ve yedek kayıpsız açılıyor
- [ ] 28 kuralın her birinde örnek sayısı yazılı; taslak paketle hepsi ekranda açılıyor (gizlenen 0)
- [ ] Heceleme ve otomatik yanıtlar, kodu görmeyen bir alt ajanın kendi hesabıyla karşılaştırılmış: uyuşmayan 0
- [ ] 11 surenin her kelimesi dersiyle bağlantılı; bağlantısız kelime 0
- [ ] `ILK-11-SURE-TECVID.md`'deki her yer ekranda işaretli ve sesli; işaretsiz kalan 0, listede olmayan fazla işaret 0
- [ ] Kelime takibi 11 surede ses ile karşılaştırılmış; uyuşmayan kelimede takip kapalı ve listesi yazılı
- [ ] İlk ve son kayıt yan yana dinleniyor; yeniden açılınca duruyor; ağa çıkmıyor (test)
- [ ] Paket yokken 3. basamak ve sure ekranı kapalı, ders yine tamamlanıyor
- [ ] 13 kural ve sure ekranına açık ve koyu temada, telefon boyutunda bakılmış
- [ ] Bağımsız inceleme ve `/code-review` yapılmış

## Senin test adımların
Onaylı Türkiye yazımı paketi gelince: Fâtiha'yı aç, evdeki mushafla yan yana koy → yazı aynı mı, dinlerken işaretlenen kelime okunan kelime mi bak.

## Sonuç
*(oturum sonunda Code doldurur)*
