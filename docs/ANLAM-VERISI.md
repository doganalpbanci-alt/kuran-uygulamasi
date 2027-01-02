# Anlam verisi (`src/data/anlam.json`)

Fâtiha ve Fîl–Nâs'ın 230 kelimesinin kaynaklı Türkçe karşılıkları. 08. oturumda hazırlandı; uygulama bu dosyayı
**henüz yüklemez** (09. oturum). Denetim: `node scripts/check-meanings.mjs` ve `tests/unit/meanings.test.js`.
Onay sayfası: `node scripts/build-hoca-anlam.mjs` (`--yazili`: kelimenin yazısıyla, yalnızca yerelde).

## Kabul koşulu
Bir kayıt ancak şunların hepsi varsa `uygun` olur; yoksa `gizli` kalır ve `neden` yazılır.
1. Karşılık, yayımlanmış bir Türkçe kelime kaynağının alıntısında geçer (`secim`: `aynen`, `seçildi` = birkaç karşılıktan
   biri, `kısaltıldı` = sondaki eki atılmış).
2. Ondan bağımsız ikinci bir kelime kaynağı aynı anlamı verir. Meal sayılmaz; Müfredât'ın başka bir maddesinde geçen ayet
   çevirisi de meal gibidir, ikinci kaynak sayılmak için kelimenin kendi maddesinden söz gerekir.
3. Kelimenin geçtiği her ayette en az iki meal bununla çelişmez; mealdeki sözler `meal`'de durur.

Bir kaynak aynı anlamı açıklıyor, yorumla genişletiyor ya da kelimeye ayrı karşılık vermiyorsa `not` yazılır; farklı bir karşılık
veriyorsa kayıt gizlenir.
Tek başına okununca yanıltan biçim kullanılmaz ("ibadet etme" emir sanılır). Karşılık hiçbir zaman hafızadan yazılmaz ya da çevrilmez.

## Kayıtlar
| Liste | İçerik |
|---|---|
| `kelimeler` | 127 sözlük maddesi. Anlam yere bağlıdır: aynı madde iki yerde farklıysa iki kayıt olur |
| `zamirler` | Maddesiz dört zamir (127'ye sayılmaz) |
| `ekler` | Ön ekler, edatlar ve bitişik zamirler; "ve" dışında karşılık verilmedi, 13. oturuma bırakıldı |
| `kopru` | Türkçede yaşayan akrabalar. `tur: "kaymış"`: Türkçedeki anlamı ayettekinden farklı. `eski`: bugün az bilinir; ipucu olarak zayıftır |

`madde`, `kelime.json`'daki sıradır; `yer`, `sure:ayet:kelime` adresidir. `ekDahil`: karşılığın içinde anlamı bulunan ekler
(`ekler` kimlikleri); listede olmayan ek karşılığa katılmamıştır. `birlikte`: karşılık yandaki bu kelimeyi de kapsar. `soru`:
hocaya sorulacak. Köprüde `kayit`: hangi kayıtlar için geçerli olduğu (din, Fâtiha 4'te kaymış, Nasr 2'de köprüdür).
Fiil "-en, -diği" ile verildiyse ("doyuran"), ek bir önceki kelimeden gelir; o kelime `birlikte`'de, yan yana değilse `not`'tadır.
Kimlikler (`anlam-<madde>-<harf>`) 09'da yayımlandıktan sonra değişmez.

Dosyada Arapça yazı yoktur; Arapça kaynakların sözleri Latin harfleriyle yazılır. Kaynakta gerçekten geçip geçmediğini
denetim betiği değil, üretim sırasındaki karşılaştırma ve bağımsız inceleme gösterir.

## Kaynaklar neden bağımsız
Kaynak listesi ve izinler: `docs/KAYNAKLAR.md` → "Kelime anlamları".
- **Müfredât** 11. yüzyıldan klasik bir sözlüktür; Türkçesi iki profesörün çevirisidir. Çevirinin köşeli ayraç içindeki sözleri çevirmenlerin eki olabilir; tek dayanak yapılmadı.
- **Tekin** çağdaş bir kelime mealidir. Açıklamalarında Müfredât'a da başvurur (kitabın tamamında 12 satırda anıyor), ama bu 11
  surenin notlarında onu kaynak göstermez; karşılıkları da sık sık ondan ayrılır. Kopya değildir, yine de aynı ilim geleneğindendir.
- **İbn Kuteybe** ve **Cevherî**, Râgıb'dan önce yaşadı. **es-Sirâc**, **Lane** ve **Salmoné** ayrı yazarlarındır.
- Râgıb'ın Arapçası ile Türkçe çevirisi tek kaynaktır. Açık Kuran ve kuranmeali.com'un kendi kelime tabloları **kullanılmadı**:
  yazarı ve kökeni belirsiz, birbirlerinden alınmış olabilirler.
