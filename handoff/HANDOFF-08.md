# HANDOFF-08 — İlk 127 kelimenin anlamları

**Dal:** `claude/08-anlamlar` · **Riskli adım:** yok (ekrana bir şey çıkmaz)

## Amaç
Fâtiha ve Fîl–Nâs'taki (105-114) 127 kelimenin kaynaklı ve çapraz doğrulanmış Türkçe anlam listesi hazır olur. Dersleri 09. oturum açar.

## Okunacaklar
- `docs/OTURUM-PLANLARI.md` → "Doğruluk kapısı" ve "8. İlk 127 kelimenin anlamları"; `docs/KAYNAKLAR.md`
- `docs/OGRENME-YONTEMI.md` → yalnızca kelime ve anlam ile ilgili bölümler; `docs/OGRENME-MOTORU.md` → öge biçimi, `anlam` türü
- `src/data/kelime.json` (yapı: `scripts/build-words.mjs`), `src/data/ilk-sureler.json`, `src/lib/learn/content.js`, `scripts/lib/sources.mjs`

## Bilinenler
- 11 surede 230 kelime, 131 gövde var: 127'si sözlük maddesi, 4'ü maddesiz zamir.
- Uygulamada kelime düzeyinde anlam verisi yok; yalnızca ayet mealleri var (`public/data/surah-N.json`, 8 Türkçe).

## P kararları
- **Anlamı yapay zekâ yazmaz, çevirmez, tamamlamaz.** Türkçe karşılık yayımlanmış bir Türkçe kaynakta geçtiği hâliyle alınır. Kaynağın
  verdiği birkaç karşılıktan ayete uyanı seçmek ve kısaltmak serbesttir; ikisi de kayda yazılır.
- **Kabul koşulu:** (1) yayımlanmış bir Türkçe sözlük ya da kelime meali; (2) ondan bağımsız ikinci bir kelime düzeyi kaynak (Türkçe, ya da klasik
  Arapça / başka dilde sözlük); (3) o ayetin en az iki mealiyle çelişmemesi. Birbirinden kopyalanmış ya da kökeni belirsiz siteler tek kaynak
  sayılır. Meal tek başına kelime kaynağı sayılmaz.
- **Ayete göre:** anlam kelimeye değil, geçtiği yere bağlanır. Aynı kelime iki ayette farklı anlama geliyorsa iki ayrı kayıt olur.
- **Uyuşmazlık:** kaynaklar ayrılıyorsa, biri bulunamıyorsa ya da emin olunamıyorsa kelime `gizli` kalır ve nedeni yazılır. Ölçüt
  gevşetilmez; gizli kalan çok olsa da sonuç geçerlidir.
- **Dinî yorum yok:** tefsir görüşleri arasında seçim yapılmaz; yorum ayrılığı olan kelime gizlenir ya da her iki karşılık kaynağıyla verilip hocaya sorulur.
- **Ekler ve zamirler** ayrı listededir, 127'ye sayılmaz; kelimenin bütününün karşılığı yalnızca kaynak öyle veriyorsa yazılır.
- **Köprü kelimeler** (Türkçede yaşayan akrabası olanlar) ve anlamı kaymış olanlar da kaynaklıdır (ör. Türkçe sözlük ya da köken sözlüğü); hafızadan yazılmaz.
- **Kaynak erişimi ve izin:** kaynağın kullanım koşulları okunur ve `docs/KAYNAKLAR.md`'ye yazılır. Yalnızca 127 kelimenin kısa karşılığı ve künyesi
  (yazar, baskı, sayfa ya da madde adresi) kaydedilir; sayfa, tarama ya da toplu döküm commit edilmez. Engelli kaynağın etrafından
  dolaşılmaz, korsan kopya kullanılmaz. Yeni quran.com verisi eklenmez.
- Veri `src/data/anlam.json`'a yazılır, uygulama henüz yüklemez. Sure dersleri açılmaz, `mufredat.json` ve ayarlar değişmez.

## Yapılacaklar
- [x] Kaynak araştırması: erişilebilen Türkçe ve klasik kelime kaynakları, bağımsızlıkları, koşulları; seçim ve gerekçe
- [x] 10 kelimelik deneme (kolay, çok anlamlı, zamirli, tartışmalı karışık); yöntem tutmuyorsa burada dur ve bildir
- [x] 127 madde: her kaynağın karşılığı, künyesi, meal kontrolü, durum (`uygun` / `gizli`) ve nedeni
- [x] 230 yerin her birinin anlam kaydına ya da zamir/ek listesine bağlanması
- [x] Köprü ve anlamı kaymış kelimeler
- [x] Denetim betiği ve birim testi: kaynak sayısı, künye, adres, boş ya da Türkçe olmayan karşılık, bağlantısız yer
- [x] Kullanıcı ve hoca için sade onay sayfası (PDF, `docs/hoca/`): kelime adresi, karşılık, kaynaklar, doğru/düzeltme kutusu; önce şüpheliler.
      Kelimenin yazısı olan sürüm yerelde üretilir, commit edilmez

## Kapsam dışı
- Ders ve sure ekranında anlam göstermek (09), 500 kelime (11), dilbilgisi (13), yayın

## Bitiş noktası
- [x] `npm run check` geçiyor; uygulamanın davranışı değişmedi
- [x] 127 maddenin tamamında durum ve kaynaklar kayıtlı; `uygun` olanların hepsi üç koşulu sağlıyor
- [x] Kaynakların uyuşmadığı hiçbir madde `uygun` değil
- [x] 230 yerin hepsi bağlı; yan kelimeye kaymış, boş ya da İngilizce karşılık 0
- [x] Yeni bağlamdaki bir alt ajan `uygun` listesinin tamamını kaynakları kendisi açarak yeniden denetlemiş; uyuşmayan giderilmiş ya da gizlenmiş
- [x] Kaynakların koşulları `docs/KAYNAKLAR.md`'de
- [x] `/code-review` yapılmış

## Senin test adımların
Onay sayfasını hoca arkadaşına göster; Arapça anlam onun alanı değilse bilen birine sorabilir.

## Sonuç
127 maddenin **90'ı uygun, 5'i yalnızca bazı yerlerde uygun, 32'si gizli**; 230 yerin 143'ünde karşılık var. Dört zamirden ikisi kısmen uygun.
Liste `src/data/anlam.json`, kurallar `docs/ANLAM-VERISI.md`, koşullar `docs/KAYNAKLAR.md` → Kelime anlamları, onay sayfası `docs/hoca/anlam-kontrol.pdf`.

| Bitiş maddesi | Kanıt |
|---|---|
| check; davranış aynı | 334 birim, 70 tarayıcı testi geçti; `src/` içinde yalnızca `anlam.json` eklendi, test uygulamanın onu yüklemediğini gösterir |
| Durum, kaynak, üç koşul | `node scripts/check-meanings.mjs`: 127 madde, 0 hata; bozuk kayıt testleri `tests/unit/meanings.test.js` |
| Uyuşmayan uygun yok | Bağımsız ajan iki turda baktı: yanlış anlam 0, gizlenmesi gereken 0 |
| 230 yer bağlı; kaymış, boş, İngilizce 0 | Aynı betik; adresler ajan tarafından sözcük çözümlemesiyle karşılaştırıldı |
| Bağımsız denetim | Kaynakları kendisi açtı. 1. tur 118 uygun kaydın tamamı; 2. tur değişen 49 kayıt ve gerisinin aynılığı. Bulgular işlendi |
| `/code-review` | 12 bulgu; hepsi işlendi |

**Kararlar**
- Asıl iki kaynak Ahmet Tekin'in kelime meali ile Râgıb'ın *Müfredât*'ının Türkçe çevirisi; yanlarında İbn Kuteybe, es-Sirâc, es-Sıhâh, Lane, Salmoné, Kubbealtı.
  Tekin kitabının başka yerlerinde Müfredât'a başvurur, bu surelerin notlarında başvurmaz; kopya olmadığı için bağımsız sayıldı.
- Müfredât'ın başka maddesinde geçen ayet çevirisi, meal gibi sayıldı ve ikinci kaynak olarak kabul edilmedi. Bu yüzden anlamı bilinen bazı
  küçük kelimeler ("muhakkak", "ey", "siz", "ki") de gizli.
- Ekle karşılanan edatlar ("-de, -den") gizlendi; "ve" dışındaki ekler 13. oturuma kaldı.
- 10 kelimelik deneme ayrı bir kayıt olarak saklanmadı: kaynaklar okunurken yapıldı, yöntem tuttuğu için aynı biçimle listenin tamamına geçildi.

**Kalan:** yapılacak madde kalmadı. Ücretli adım olmadı; erişimi reddeden siteler (TDV, Nişanyan, TDK) kullanılmadı.

**Not (P'ye)**
- **09 için karar ister:** Her surede gizli kelime var (en az 4, en çok 14 yer). "Anlamların %90'ı" ölçütü (`isSurahLearned`) gizli
  kelimeleri saymamalı; yoksa hiçbir sure tamamlanamaz.
- Gizli 27 kaydın sorusu onay sayfasının başında. Hoca yanıtı ikinci kelime kaynağının yerine geçer mi, P karar vermeli.
- Alıntılar kısa, ama Tekin, Müfredât çevirisi ve Kubbealtı telifli; yeniden yayımlama izni alınmadı. 09'da ekranda yalnızca karşılık ve künye göstermek yeterli.
- Kelime yazılı onay sayfası: `node scripts/build-hoca-anlam.mjs --yazili` → `.cache/hoca/` (depoya girmez).

**Hocaya sorulacaklar:** `docs/hoca/anlam-kontrol.pdf` 1. bölüm.

**P kararları (2 Ocak 2027, oturumdan sonra; 09 için geçerli)**
- "Anlamların %90'ı" ölçütü (`isSurahLearned`) yalnızca `uygun` kelimeleri sayar; ekranda kaç kelimenin gizli olduğu da yazar.
- Hocanın yanıtı, kelimeyi açıklayan en az bir yayımlanmış kaynakla aynı yöndeyse eksik ikinci kaynağın yerine geçer ve "hoca onayı" diye
  kaydedilir. Kaynakların yorum bakımından ayrıldığı kelimede (ör. Kevser, Samed) hocanın seçtiği karşılık, öteki görüşlerin de bulunduğu notuyla verilir.
- Ekranda yalnızca karşılık ve künye görünür; kaynak alıntıları gösterilmez.
