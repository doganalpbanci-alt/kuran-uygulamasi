# Günlük Kur'an

Kıraat dinlerken Türkçe okunuşu ve meali eş zamanlı takip edebileceğin, offline
çalışan bir PWA. Günlük okuma alışkanlığı için basit bir streak takibi içerir.

Kapsam: **Kur'an'ın 114 suresinin tamamı** (6236 âyet) — her biri 12 meal,
İbn Kesir tefsiri, 12 karinin ayet ayet ve kesintisiz tilaveti, kelime
zaman damgaları ve Türkçe okunuşla birlikte. Ayrıca sık okunan üç kısmi
bölüm ayrı kayıt olarak durur: Âyetü'l-Kürsî (Bakara 255), Âmenerrasûlü
(Bakara 285-286) ve Haşr suresinin son 3 âyeti — toplam 117 bölüm.

Ana ekrandan **Mushaf sırası** ile **Nüzûl sırası** (iniş sırası) arasında
geçiş yapılır; hangisi seçiliyse sure kartında o sıra numarası görünür.
Liste 114 sure uzunluğunda olduğu için üstünde bir **arama kutusu** var:
sure adı ("kehf"), Türkçe anlamı ("mağara") veya sure numarası ("18") ile
aranır; arama Türkçe harf ve aksan farklarına duyarsızdır ("ihlas" =
"İhlâs"). Kısmi bölümler ait oldukları surenin hemen ardında listelenir.

## Veri mimarisi

Ayet ve tefsir verisi uygulamayla paketlenmez. `src/data/index.json`
(~132 KB) yalnızca bölüm listesi, kariler, mealler ve tefsir listesini
taşır; her bölümün ayetleri `public/data/surah-<id>.json`, tefsiri
`public/data/tafsir-<tefsir>-<id>.json` dosyasındadır ve bölüm ilk
açıldığında indirilip service worker tarafından kalıcı olarak
cache'lenir.

Sebep boyut: 114 surenin tamamı `public/data` altında **43 MB** tutuyor
(en büyüğü Bakara: 2.4 MB, gzip 0.9 MB). Tek pakette bunun taşınması
mümkün değil; bu yüzden uygulamanın kendisi 94 KB gzip kalıyor,
indirilen bölüm ise kalıcı olarak çevrimdışı çalışıyor. Bedeli, bir
bölümün **ilk** açılışında internet gerekmesidir.

Bir bölüm dosyasının içinde yerin çoğunu meal (12 meal), kelime zaman
damgaları (12 kari) ve kesintisiz tilavetin mutlak zaman damgaları
kaplar; Arapça metnin kendisi %5 civarındadır.

## Tefsir

Okuma ekranındaki **"Tefsiri aç"** ile açılır. Tefsirler ayet ayet değil
ayet gruplarına göre yazıldığı için blok blok gösterilir (İbn Kesir'de
Alak 1-5 tek blok).

Şu an tek kaynak var: **Ibn Kathir (Abridged)**, İngilizce, quran.com
üzerinden. **Türkçe tefsir hiçbir açık API'de bulunamadı** — quran.com'un
20 tefsirinin hiçbiri Türkçe değil (Arapça 7, Urduca 4, Bengalce 4,
İngilizce 3, Rusça 1, Kürtçe 1), Açık Kuran'da tefsir ucu yok, Diyanet'in
açık API'si yok. Türkçe kaynak araştırması sürüyor.

114 surenin 113'ünde tefsir var. Tek istisna **Fil suresi (105)**:
quran.com'un İbn Kesir kaydı bu surenin beş ayetini de boş döndürüyor
(kaynak eksiği, çekim hatası değil). O bölümde tefsir ekranı "Bu bölüm
için tefsir bulunamadı." der; doğrulama script'i de bunu bilinen eksik
olarak işaretler.

Blok sınırları `tafsirs/<id>/by_chapter/<sure>` ucundan çıkarılıyor: bu uç
sureyi ayet ayet döndürüyor ve metni yalnızca bloğun **ilk** ayetine
koyuyor, sonrakiler boş geliyor — yani bir metin, bir sonraki dolu ayete
kadar sürüyor.

> `by_ayah` ucu bu iş için kullanılamaz. `verses` alanında bloğun gerçek
> aralığını değil sabit 10'luk bir pencere veriyor (74:11 sorgusunda
> "11-20" diyor, oysa blok 11-30'u kapsıyor) ve aralık dışı bir ayet
> sorulduğunda hata vermek yerine sessizce bir önceki bloğu döndürüyor.
> Bu uca dayanan ilk sürüm hem aralıkları yanlış etiketliyor hem aynı
> bloğu tekrar tekrar kaydediyordu; Müddessir'de 21-30 ile 48-56 hiçbir
> bloğa düşmüyordu.

Tefsir metni kaynakta HTML olarak geliyor; çekerken script/style/olay
öznitelikleri ayıklanıyor (`sanitizeHtml`).

114 surenin tamamı `ENTRIES` içinde otomatik üretilir; ayrıca bir kısmi
bölüm eklemek için `scripts/fetch-surahs.mjs` içindeki `PARTIAL_ENTRIES`
listesine kayıt eklenir. Bir surenin bir bölümü
alınacaksa `from`/`to` verilir; bu durumda besmele satırı eklenmez ve
Türkçe meal sesi olmaz (Açık Kuran sesi sure başına tek dosya sunuyor,
Âmenerrasûlü için bu Bakara'nın tamamı olurdu). Arapça tilavet ayet
başına ayrı dosya olduğundan kısmi bölümlerde de sorunsuz çalışır.

## Günlük Okumalar

Ana ekrandaki 📿 ile açılır. Sahih hadislerde okunması tavsiye edilen
17 öğelik sabit bir liste — `src/data/daily-recitations.json`. Ekranda
iki sekme var:

- **Günlük Okumalar** — Kur'an tabanlı 5 öğe (`category: "okumalar"`,
  `type: "quran"` / `"quran-group"`): İhlâs+Felâk+Nâs, Âyetü'l-Kürsî
  (Bakara 255), Âmenerrasûlü, Mülk, Haşr'ın son 3 âyeti. Bunların metni
  burada tekrar yazılmaz; `entryId`/`entryIds` alanı `src/data/index.json`
  içindeki gerçek bölüme işaret eder ve dokununca doğrudan mevcut
  `ReadingScreen`'e (tüm ses/tefsir/meal altyapısıyla) gidilir. Âyetü'l-
  Kürsî ve Haşr'ın son 3 âyeti, Âmenerrasûlü'nün kullandığı `from`/`to`
  düzeniyle bölüm listesine eklendi — hassas bir konuda ikinci bir elle
  Kur'an metnini yeniden yazmamak, doğrulanmış bir hattan beslenmek için.
  Bir öğenin verisi henüz çekilmemişse (`getEntry` bulamazsa)
  ekran çökmek yerine "Veri hazırlanıyor" gösterip devre dışı bırakır.
- **Dualar** — 12 hadis kaynaklı zikir/dua (`category: "dualar"`,
  `type: "dhikr"`): Sayyidü'l-İstiğfâr, korunma duası, rıza duası,
  afiyet duası, sabah rızık/ilim/amel duası, işlerin kolaylaşması
  duası, sıkıntı ve borçtan korunma duası, evden çıkış duası, yatış
  duası, sübhânallâhi ve bihamdihî, kelime-i tevhid, "cennet hazinesi".
  Bunlar Kur'an değil; kendi `arabic`/`transliteration`/`meaning`
  alanlarını taşıyıp ayrı bir `DhikrDetailScreen`'de gösterilir.

Her öğe bir veya daha fazla `tags` taşır: `sabah_rutini`, `gece_rutini`,
`namaz_sonrasi`, `gun_ici`. Ekranın üstündeki vakit çipleri (**Tümü /
Sabah Rutini / Gece Rutini / Gün İçi**) yalnızca aktif sekmedeki
öğeleri filtreler; `namaz_sonrasi` bilinçli olarak ayrı bir çip değil
(kullanıcı isteğiyle) — o etiketi taşıyan öğeler (Âyetü'l-Kürsî, Haşr
son 3 âyet) yalnızca kart üzerindeki metinde ("Namaz sonrası…") görünür,
"Tümü" ile veya diğer eşleşen etiketleriyle (`gece_rutini`/`sabah_rutini`)
listelenebilirler.

Metinler tek kaynaktan (kullanıcının verdiği hadis atfı) değil, her biri
için bağımsız aramayla (mümkün olduğunda iki farklı kaynaktan) çapraz
doğrulandı. Doğrulama bir gerçek sorun çıkardı: **Rıza Duası**'nın
"…ve rasûlâ" ile biten hâli hiçbir hadiste birebir geçmiyor, ve
"sabah/akşam" olarak bilinen rivayet (İbn Mâce) zayıf (dai'f) kabul
ediliyor. Uygulamadaki metin bunun yerine yalnızca akşama özgü, daha
sağlam Tirmizî rivayetini ("...nebiyyen" ile biten, hasen-garîb) kullanır
ve kaynak alanında bu derecelendirme açıkça belirtilir
(`"Tirmizî, De'avât, 13 (hasen-garîb)"`) — ekrandaki "Sabah" etiketi
yalnızca vakit filtresi içindir, hadisin akşama özgü olduğu gerçeği
değişmez. Diğer on bir zikir/dua sahih olarak doğrulandı; ikisinde
(Korunma ve Afiyet duaları, Ebû Dâvûd'un Edeb kitabındaki 101 ve 110
numaralı babları) metin ve hadis sahihliği teyit edildi ama bab
numarası farklı baskı/konkordans farkları yüzünden bağımsızca
doğrulanamadı — yanlış olduklarına dair bir bulgu da yok. Sonradan
eklenen iki dua da (işlerin kolaylaşması — İbn Hibbân, es-Sahîh IX/311;
sıkıntı ve borçtan korunma — Buhârî, De'avât 35) aynı titizlikle
doğrulandı; ikisi de sahih.

## Kur'an tabanlı öğeler ve sekme

Sure ekranı üç sekmeden oluşur:

- **Arapça + Meal** (varsayılan) — Arapça metin, altında seçili meal.
  Arka planda Arapça tilavet çalar, aktif ayet ve okunan kelime vurgulanır.
- **Okunuş** — Arapça metin, altında Latin okunuşu. Yine tilavet eşliğinde;
  sesi takip ederek okumak için.
- **Meal** — sadece meal, kesintisiz okuma için. Ayrıca "Meali dinle" ile
  Türkçe meal sesi çalınabilir.

Ses kaynakları:

- **Arapça tilavet** — 23 kari arasından seçilebilir (varsayılan Mishari
  Rashid al-Afasy). Kariler takip seviyesine göre gruplanır, çünkü kelime
  zaman damgasını yalnızca Quran.com veriyor:

  | Seviye | Kari | Takip |
  |---|---|---|
  | `word` | Quran.com'un 12 karisi | kelime + ayet |
  | `verse` | everyayah'dan 11 kari (Yasser Al-Dosari, Maher Al-Muaiqly, Saad Al-Ghamdi, Al-Juhany, Al-Qatami, Jibreel, Fares Abbad, Al-Hudhaify, Ayyoub, Al-Budair, Mahmoud Ali Al-Banna) | yalnızca ayet |
  | `none` | Islam Sobhi (mp3quran) | takip yok, yalnızca dinleme |

  Zaman damgası taşımayan kariler (`verse` ve `none`) veri dosyasında
  değil `src/lib/extraReciters.js` içinde tanımlıdır — yeni bir tane
  eklemek tek satırdır, veriyi yeniden çekmek gerekmez.

  `verse` seviyesinde ayet başına ayrı dosya olduğu için çalan dosya
  zaten o ayettir — vurgu ve otomatik kaydırma çalışır, kelime imleci
  çalışmaz. `none` seviyesinde yalnızca sure başına tek kayıt vardır;
  hiçbir vurgu yapılmaz ve sure ortasından alınan bölümlerde (Âmenerrasûlü)
  bu kari kullanılamaz.

  Ayarlardan iki oynatma biçimi seçilir:

  - **Ayet ayet** (varsayılan) — her ayet ayrı kayıt. Geçişler için iki ses
    elementi dönüşümlü kullanılır: biri çalarken diğeri sıradaki ayeti
    tamamen yükler, böylece ayet arası bekleme kalmaz.
  - **Baştan sona kesintisiz** — sure tek kayıt olarak akar. Aktif ayet ve
    okunan kelime, dosyaya göre mutlak zaman damgalarından bulunur.

  Her iki biçimde de ayete dokununca o ayetin başına dönülür ve imleç
  oraya senkronlanır. Kesintisiz kayıt yalnızca tam surelerde vardır;
  Âmenerrasûlü gibi kısmi bölümlerde ayet ayet çalınır.

  Kaynak: ayet başına kayıt
  ([Quran.com API](https://api-docs.quran.foundation/)). Ayet senkronu
  kendiliğinden kesin; kelime zaman damgaları da geldiği için imleç
  okunan kelimeyi birebir takip eder. Kari, Ayarlar'dan değiştirilir ve
  zaman damgaları kari başına ayrı tutulduğu için imleç her karide
  doğrudur.
- **Türkçe meal sesi** — sure başına tek mp3
  ([Açık Kuran API](https://api.quran.so)).

  > **Dikkat:** Bu kayıt, ekranda seçili mealin seslendirmesi değildir.
  > Açık Kuran sure başına tek bir Türkçe ses sunuyor ve `author`
  > parametresi ne olursa olsun aynı dosyayı döndürüyor — yani ses başka
  > bir çeviriden okunuyor. Bu yüzden meal dinlerken metinde ayet ya da
  > kelime vurgusu yapılmaz. Bu ses arka planda çalmaya devam eder ve
  > kilit ekranı kontrollerini destekler (Media Session API).

## Kari ve meal seçimi

Sure ekranındaki ⚙ ile açılan panelden kari ve meal anında
değiştirilebilir — ana ekrana dönüp Ayarlar'a girmeye gerek yok. Seçim
uygulandığında panel açık kalır, böylece karileri dinleyerek
karşılaştırmak kolaydır. Aynı listeler Ayarlar ekranında da var; ikisi
`src/components/Pickers.jsx` içindeki ortak bileşenleri kullanır.

12 meal arasından seçim yapılır; seçim bütün sekmelere uygulanır.

- **Türkçe** (Açık Kuran): Diyanet İşleri, Elmalılı Hamdi Yazır, Elmalılı
  (sadeleştirilmiş), Ali Bulaç, Muhammed Esed, Süleyman Ateş, Yaşar Nuri
  Öztürk, Hasan Basri Çantay
- **English** (Quran.com): Saheeh International, M.A.S. Abdel Haleem,
  M. Pickthall, A. Yusuf Ali

Offline çalışması için hepsi uygulamaya gömülüdür; liste bu yüzden dar
tutulmuştur. Genişletmek için `scripts/fetch-surahs.mjs` içindeki
`TR_TRANSLATION_IDS` / `EN_TRANSLATION_IDS` listelerine ekleyip scripti
yeniden çalıştırmak yeterli.

İki kaynağın id uzayları çakıştığı için (Açık Kuran'da 22 = Muhammed
Esed, Quran.com'da 22 = A. Yusuf Ali) id'ler `tr-11`, `en-20` biçiminde
öneklenir.

### Ayet ayet çeviren mealler

Bazı mealler birden çok ayeti tek cümlede çevirip aynı metni o aralıktaki
her ayete tekrar yazar. 114 surenin 6236 ayeti genelinde:

| Meal | Durum |
|---|---|
| Ali Bulaç, Muhammed Esed, Süleyman Ateş, Yaşar Nuri Öztürk | tamamen ayet ayet |
| Saheeh International, Abdel Haleem, Yusuf Ali | tamamen ayet ayet |
| M. Pickthall | 1 grup |
| Elmalılı Hamdi Yazır | 19 grup |
| Elmalılı (sadeleştirilmiş) | 24 grup |
| Hasan Basri Çantay | 132 grup (%5 ayet birleşik) |
| Diyanet İşleri | 316 grup (%12 ayet birleşik) |

Tilavet ve okunuş sekmelerinde meal her ayetin altında gösterilir —
birleşik çevirilerde metin tekrar eder, bu ayet takibini kolaylaştırdığı
için bilinçli bir tercihtir. **Meal sekmesinde** ise ardışık aynı metinler
tek bloğa toplanır ve `3-7` gibi bir aralık etiketiyle gösterilir; metnin
başındaki `(3-7)` öneki ayıklanır. Gruplama seçili meale göre çalışma
anında hesaplanır (Yasin'de Diyanet 77 blok, Ali Bulaç 83 blok verir).

Okunuş ve meal metinleri Açık Kuran'dan, Arapça kelime metinleri ve
tefsir Quran.com'dan gelir; hepsi build-time çekilip yukarıdaki veri
dosyalarına yazılır.

## Geliştirme

```bash
npm install
npm run dev
```

## Sure verisini yeniden çekmek

Veri dosyaları build-time üretilir, uygulama çalışırken API'ye gitmez.
Yeniden çekmek için:

```bash
node scripts/fetch-surahs.mjs
```

Script kaldığı yerden devam eder: her bölüm bittiğinde ara kaydı
`.cache/entries/` altına yazılır ve yeniden çalıştırıldığında tamamlanan
bölümler atlanır (114 sure yaklaşık 4000 istek, tek oturumda ~15 dakika).
Seçenekler:

```bash
node scripts/fetch-surahs.mjs              # eksikleri çeker
node scripts/fetch-surahs.mjs --force      # her şeyi yeniden çeker
node scripts/fetch-surahs.mjs --only 2,36  # yalnızca verilen bölümler
```

Bir bölüm çekilemezse script durmaz: hatayı not eder, kalanlara devam
eder, sonunda çekilemeyenleri listeler ve exit 1 ile biter.

### Türkçe kaynağın adres değişikliği (api.acikkuran.com → api.quran.so)

Türkçe meal ve okunuşun kaynağı olan `api.acikkuran.com` 6 Ağustos
2026'da erişilemez hâle geldi; Google'ın herkese açık DNS sunucusuna
doğrudan sorulduğunda yanıt `Status: 3` (**NXDOMAIN**) — alan adının
kaydı dünya genelinde yok, sandbox'a özgü bir engel değil.

Kesinti kalıcı çıktı: Açık Kuran **quran.so** adı altında sürüyor ve API
`https://api.quran.so` adresine taşınmış. Şema ve yazar id'leri aynı
kaldığı için (`/authors`, `/surah/<id>?author=<n>`) tek satırlık bir
adres değişikliğiyle tüm veri yeniden çekilebildi; kesinti sırasında
kullanılan alquran.cloud yedeği (`scripts/fetch-fallback-items.mjs`) bu
yüzden kaldırıldı — artık bütün bölümler tek ve aynı kaynaktan geliyor.

Tek kayıp **Suat Yıldırım** meali: yeni kaynağın yazar listesinde yok
(eski id 26 karşılıksız). Yerine **Hasan Basri Çantay** eklendi, meal
sayısı 12'de kaldı. Ayarlarında Suat Yıldırım seçili olan bir kullanıcı
otomatik olarak varsayılan meale (Diyanet İşleri) döner —
`getTranslation()` tanımadığı id'de varsayılana düşer.

## Veri doğrulama

Meal ve tefsir hassas içerik: tek ayetlik bir kayma sessizce yanlış anlam
üretir, üstelik ekranda gayet normal görünür. Bu yüzden çekme adımının
çıktısı ayrı bir scriptle kaynağa geri sorulur:

```bash
node scripts/verify-data.mjs   # hata varsa exit 1
```

Script çekme fonksiyonlarını kullanmaz, API'yi bağımsız olarak yeniden
sorgular — çekmedeki bir hata doğrulamada tekrarlanmasın diye. Örnekleme
de yapmaz: **her bölümün her ayetini, her meal için tek tek** karşılaştırır,
çünkü kayma hatası tam olarak örneklemenin kaçırdığı hatadır. 117 bölüm
için 2805 kontrol çalışır. Denetlenenler:

- ayet sayısı ve numaraların sürekliliği,
- besmele satırının bulunması gereken yerde bulunması (Fatiha'da besmele
  1. ayetin kendisi, Tevbe'de hiç yok, kısmi bölümlerde olmaz),
- 8 Türkçe mealin her ayeti (Açık Kuran'a karşı),
- 4 İngilizce mealin her ayeti (`verse_key` + `resource_id` ile eşleştirilerek),
- Arapça kelimelerin birleşimi ile ayetin kendi metni,
- kelime zaman damgalarının kelime sayısıyla birebir tutması (12 kari),
- Türkçe meal sesi ve 12 karinin kesintisiz tilavet adreslerinin varlığı
  (kısmi bölümlerde ikisinin de olmaması),
- tefsir bloklarının kaynaktan bağımsız yeniden kurulup birebir tutması ve
  bölümü boşluksuz kapsaması,
- **iki kaynağın ayet hizası**: Arapça metin quran.com'dan, meal ve okunuş
  Açık Kuran'dan geliyor. Diğer kontroller her kaynağı kendi içinde
  doğruluyor; bu kontrol ikisinin *aynı ayet numaralandırmasını*
  kullandığını doğruluyor — kaymış olsaydı meal sessizce yanlış ayete
  yapışırdı. 6236 ayetin tamamında iki kaynağın Arapça metni
  karşılaştırılır. İki imla farklı olduğu için (quran.com Uthmani "الكتب",
  Açık Kuran imlâî "الكتاب") hareke/elif/hemze düşürülüp ünsüz iskeleti
  karşılaştırılır; eşik ölçümle konmuştur: doğru eşleşmelerin en düşük
  benzerliği 0.85, bir ayet kaydırılmış eşleşmelerin en yükseği 0.41,
  sınır 0.60.

Karşılaştırmadan elenen farklar; hiçbiri harf/anlam farkı değil:
dipnot referansları (`<sup>`, uygulamada da gösterilmiyor), yalnızca kelime
bazlı metinde bulunan iklab işaretleri (U+06ED, U+06E2), birleşik işaret
sırası (NFC ile eşitleniyor: 81:1'de kaynak "şedde + fetha", kelime metni
"fetha + şedde" veriyor) ve görünmez yön işaretleri (RLM/LRM).

İki ayet ayrıca açık bir istisna listesinde: **11:13** ve **80:25**.
quran.com'un kendi iki ucu bu ayetlerde elifi farklı yazıyor (kelime
bazlı uç "افْتَرَاهُ" / "اَنَّا", ayet bazlı uç "ٱفْتَرَىٰهُ" / "أَنَّا").
Aynı kelime, kaynağın kendi içinde tutarsız imla. Liste bilinçli olarak
dar tutuldu: bu iki ayet dışında herhangi bir Arapça farkı hâlâ hata
sayılır. Aynı şekilde Fil suresinin (105) tefsiri kaynakta boş olduğu
için "bilinen eksik" sayılır.

Çıkış kodu: 0 = hepsi geçti, 1 = gerçek başarısızlık var, 2 = başarısızlık
yok ama bir kısmı kaynağa erişilemediği için atlandı. Son çalıştırmada
**2805 kontrolün tamamı geçti**, 6236 ayetin hizasında sapma çıkmadı.

## İşaretlenenler, yer işaretleri ve erişilebilirlik

Üçü de `localStorage`'da tutulur (`lib/favorites.js`, `lib/bookmarks.js`,
`lib/appearance.js`); veri çekme mimarisiyle ilgisi yok, uygulama
çalışırken eklenip kaldırılır.

- **İşaretlenenler.** Ana ekrandaki sure kartlarının ☆'ı ve okuma ekranı
  başlığındaki ☆ aynı listeye yazar. "★ İşaretlenenler" filtresi ana ekranda
  yalnızca işaretlenen sureleri gösterir; sıralama (mushaf/nüzûl) filtreden
  bağımsız çalışmaya devam eder.
- **Yer işaretleri.** Arapça+Meal ve Okunuş sekmelerinde her ayetin
  yanındaki 🔖 ile o ayete yer imi konur. Bölüm verisi lazy yüklendiği
  için Yer İşaretlerim ekranı ayrıca indirme yapmasın diye sure adı ve
  kısa bir önizleme (okunuşun ilk ~90 karakteri) işaretlenirken
  denormalize edilip saklanır. Listeden bir yer imine dokunmak ilgili
  bölümü açıp o ayete bir kez kaydırır ve teal bir halkayla vurgular —
  bu, o an çalan ayeti gösteren altın halkadan bilerek farklı bir renk
  (ikisi karışmasın diye). Meal sekmesi ayetleri aralık bazlı gruplandığı
  için (bkz. altındaki tablo) yer iminden gelindiğinde sekme otomatik
  olarak Arapça+Meal'e döner.
- **Erişilebilirlik.** Ayarlar'daki yazı boyutu (5 kademe) ve okuma fontu
  (Serif/Sans) seçimi yalnızca okuma alanını ölçekler — Arapça metin,
  meal, okunuş, tefsir. Üst bar, düğmeler ve boşluklar Tailwind'in sabit
  sınıflarını kullanmaya devam ettiği için düzen bozulmaz. Uygulama bunu
  tek bir `--font-scale` CSS değişkeniyle yapar; bileşenler boyutu
  doğrudan yazmak yerine `calc(1rem*var(--font-scale,1))` gibi ifadelerle
  bu değişkeni okur. Font seçimi de aynı mantıkla `--font-reading`
  değişkenini günceller (bileşenler zaten `font-[var(--font-reading)]`
  kullanıyordu, ek değişiklik gerekmedi). Her iki değişken de sayfa ilk
  render edilmeden önce `main.jsx`'te uygulanır ki kayıtlı ayar bir an
  için varsayılana dönüp geri sıçramasın.

## Yedekleme

**Ayarlar → Yedekleme**, `quran-app:` ile başlayan bütün localStorage
kayıtlarını tek bir JSON dosyasında indirir ve geri yükler
(`src/lib/backup.js`). Değerler ham metin olarak taşındığı için geri
yüklenen kayıt birebir aynıdır; sonradan eklenen `quran-app:` anahtarları
yedeğe kendiliğinden girer. İndirilen ses ve sure dosyaları dahil değildir.

Dosyada biçim sürümü, tarih ve SHA-256 sağlama toplamı bulunur. Bozuk,
elle değiştirilmiş, yabancı ya da daha yeni sürümde alınmış dosya
reddedilir. Geri yükleme önce mevcut ve yedekteki sayıları gösterip onay
ister; yazma yarıda başarısız olursa eski kayıtlara döner. Yedekte
**bulunmayan** kayıtlar silinmez: eski bir yedek, sonradan eklenmiş bir
bölümün ilerlemesini götürmez.

Uygulama açılışta tarayıcıdan kalıcı saklama ister
(`navigator.storage.persist`); Firefox bunu izin penceresiyle sorduğu için
orada istek yalnızca "Yedekle"ye dokununca yapılır. Ayarlar dışında bir
kayıt varsa ve hiç yedek yoksa ya da son yedek 30 günden eskiyse Ayarlar'da kısa bir hatırlatma görünür.

## Kelime imleci

Ses çalarken o an okunan kelime vurgulanır; öncesi koyu, sonrası soluk
gösterilir. İki modda kaynağı farklıdır:

- **Tilavet modunda kesin.** Quran.com kelime bazlı zaman damgası
  (segments) verdiği için vurgulanan kelime sesin tam olarak okuduğu
  kelimedir. Ek bir ayar veya senkron gerekmez. Zaman damgaları her kari
  için ayrı tutulur. Kaynakta 57.072 kelime-zamanının 224'ü (%0,4) sıfır
  uzunlukta; o kelimeler vurgulanmadan geçilir, oynatma etkilenmez.
- **Meal modunda tahmini.** Kelime zaman damgası olmadığından konum,
  ayet içindeki ilerlemeden kelime uzunluklarına göre kestirilir;
  aşağıdaki senkron adımı yapıldıkça isabeti artar. Ayarlar'dan
  kapatılabilir.

### Arapça yazımı

Uygulama quran.com'un Medine yazımıyla gelir; bu metin cihazdaki hazır yazı tipiyle gösterilir.
**Ayarlar → Arapça yazımı**'ndan metin paketi yüklenince Türkiye yazımı varsayılan olur, Medine
yazımı seçenek kalır. Paket IndexedDB'de durur, yedeğe girmez (`src/lib/packages.js`) ve yalnızca
`src/data/packages.json` içindeki SHA-256 özetine uyuyorsa kabul edilir. Paketteki her parça zaman
damgalı bir kelimeye karşılık geldiği için kelime imleci iki yazımda da aynı çalışır.

Türkiye yazımı uygulamayla gelen Scheherazade New ile çizilir. Paketin üretimi ve doğrulanması:
[docs/TURKIYE-YAZIMI.md](docs/TURKIYE-YAZIMI.md).

## Ayet-ses senkronu

Sure sesleri tek parça mp3 olduğundan ayet başlangıç zamanları otomatik
değildir. Uygulama içinde **Ayarlar → Senkron moduna git** ile her sure için
sesi dinleyip ayete geldiğinde "Bu ayet burada başlıyor" tuşuna basarak zaman
damgası girilebilir. Bu değerler tarayıcının localStorage'ında saklanır ve
"Dışa aktar (JSON)" ile yedeklenebilir. Zaman damgası girilmemiş ayetler için
uygulama sure süresine oranlayarak kaba bir tahmin kullanır.

## Offline kullanım

Uygulama kabuğu (arayüz, ayet metinleri, mealler) service worker ile
precache edilir; ilk açılıştan sonra internet olmadan da çalışır.

Ses dosyaları büyük olduğu için otomatik indirilmez. Okuma ekranındaki
**"Offline'a indir"** ile o an seçili ses kaynağı sure sure indirilir;
indirilenler "Kaldır" ile silinebilir.

Tilavet ayet başına ayrı dosya olduğundan indirme dosya dosya ilerler
(örn. Kehf için 111 parça). Türkçe meal ise sure başına tek büyük
dosyadır (Mülk 13 MB, Yasin 28 MB, Vakıa 15 MB, Kehf 59 MB).

Bu adım şart: `<audio>` elementi ses dosyalarını her zaman Range
(206 Partial Content) isteğiyle çeker ve kısmi yanıtlar cache'lenmez —
yani sadece dinlemek dosyayı offline'a almaz. İndirme, tam dosyayı
service worker'ın okuduğu cache'e yazar; workbox'ın `rangeRequests`
eklentisi de bu tam yanıttan Range dilimlerini servis eder.

> **Kısıt yalnızca Türkçe meal sesinde:** `audio.acikkuran.com`
> yanıtlarında `Access-Control-Allow-Origin` başlığı yok, bu yüzden
> indirme tarayıcı tarafından engellenir (dinleme etkilenmez, `<audio>`
> CORS istemez). Quran.com tarafı `Access-Control-Allow-Origin: *`
> gönderdiği için **tilavet offline'a sorunsuz indirilebilir**.

## GitHub Pages

`.github/workflows/deploy.yml` her dalda `npm run check` çalıştırır;
varsayılan dalda kontrol geçerse siteyi yayınlar. Önceki sürüme dönüş:
[docs/YAYIN.md](docs/YAYIN.md). Depo ayarlarında **Settings → Pages → Source** mutlaka
**GitHub Actions** olmalıdır.

"Deploy from a branch" seçilirse GitHub depo kökünü olduğu gibi sunar;
bu bir Vite projesi olduğu için derlenmemiş `index.html` yayınlanır,
`/src/main.jsx` bulunamaz ve site boş açılır. Workflow bunu kendi
düzeltmeyi dener (`configure-pages` `enablement: true`), ama ayar elle
de değiştirilebilir.

Pages projeyi `/<depo-adı>/` altında sunduğu için build `BASE_PATH` ile
yapılır; workflow bunu depo adından otomatik verir. Yerelde kök dizin
kullanılır, ek bir şey gerekmez.

## Build ve kontrol

```bash
npm run build
npm run check   # lint + birim testleri + derleme + tarayıcı testleri
```

Tarayıcı testleri (Playwright) derlenmiş sürümü yayındaki gibi
`/kuran-uygulamasi/` altında açar. Chromium bulunamazsa bir kez
`npx playwright install chromium` gerekir.

## Öğren (deneme)

Günlük okuma dersi; Ayarlar → "Öğren (deneme)" ile açılır, varsayılan kapalıdır.
Tekrar zamanını `ts-fsrs` hesaplar. İçerik ve kayıt biçimi:
[docs/OGRENME-MOTORU.md](docs/OGRENME-MOTORU.md).

## Teknoloji

- React + Vite
- Tailwind CSS v4
- vite-plugin-pwa (offline service worker, manifest)
- State: React hooks + localStorage (ek state kütüphanesi yok)
