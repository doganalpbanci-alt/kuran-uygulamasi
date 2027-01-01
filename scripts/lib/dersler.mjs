/**
 * Okuma müfredatının elle yazılan bölümü: ders sırası, açıklamalar, kaynaklar.
 * Örnek adreslerini build-mufredat.mjs seçer. Açıklamalar kaynak sayfasından
 * alınmış, kısaltılarak yeniden yazılmıştır; `source` sayfaları gösterir.
 */
const BOOKS = {
  hz: 'MEB, Kur’an-ı Kerim Hazırlık Sınıfı Ders Kitabı (PDF 03.10.2026)',
  eb: 'MEB, Elif Ba – Kur’an Okumaya Giriş (2020)',
  m5: 'MEB, Kur’an-ı Kerim 5. Sınıf Ders Kitabı (PDF 03.10.2026)',
  te: 'Diyanet, Tecvidli Elifbâ – Kur’an Öğreniyorum (1. baskı 2025, yayın no 2763)',
  ko: 'Diyanet, Elifbâ – Kur’an Öğreniyorum (4. baskı 2025, yayın no 2498)',
}
/** "te31" → Tecvidli Elifbâ, basılı sayfa 31. */
export const source = (key) => ({ title: BOOKS[key.slice(0, 2)], where: `s. ${key.slice(2)}` })

/**
 * Harf grupları. MEB ve Diyanet alfabe (şekil) sırasını izler; burada sık
 * harfler öne alındı, MEB'in "farkı fark edin" kümeleri (eb14) aynı gruba konmadı.
 */
export const GROUPS = ['المن', 'هیور', 'بفعد', 'تكقس', 'حذشط', 'جخصز', 'ضثغظ']
export const SOUNDS = ['اع', 'حخه', 'زذظ', 'سثص', 'دتط'] // eb14
export const SHAPES = ['بتث', 'جحخ', 'عغ', 'دذ', 'رز', 'سش', 'صض', 'طظ', 'فق', 'اكل'] // hz37
export const HAREKE = [
  ['064E', 'ustun', 'Üstün', 'Harfin üstündeki eğik çizgidir. İnce harfe "e", kalın harfe "a" sesi verir.', ['hz43', 'eb17', 'te10']],
  ['0650', 'esre', 'Esre', 'Harfin altındaki eğik çizgidir. İnce harfe "i" sesi verir; kalın harfte "ı-i" arası bir ses duyulur.', ['hz43', 'hz44', 'eb18', 'te11']],
  ['064F', 'otre', 'Ötre', 'Harfin üstündeki, küçük vava benzeyen işarettir. İnce harfe "u-ü" arası, kalın harfe "u" sesi verir.', ['hz43', 'hz45', 'eb19', 'te12']],
]

const rule = (id, stage, title, teaches, marks, body, ask, source, extra = {}) => ({ id, stage, title, teaches, marks, body, ask, source, ...extra })

/** Kurallar, öğretim sırasıyla. `teaches`: okuma.mjs'teki bilgi adları; `focus`: örneklerin dengeleneceği durumlar. */
export const RULES = [
  rule('cezm', 2, 'Cezim', ['cezm'], ['0652'],
    'Harfin üstündeki küçük yuvarlak işarettir. Cezimli harfin kendi harekesi yoktur: önceki harfe bağlanarak okunur, sonuna sesli harf eklenmez.',
    'Kelimeyi oku: cezimli harfi önceki harfe bağladın mı, arkasına ses ekledin mi?', ['hz46', 'te13']),
  rule('ra', 2, 'Ra harfinin kalın ve ince okunuşu', ['ra-sakin'], [],
    'Ra üstün ve ötreyle kalın, esreyle ince okunur. Ra cezimliyse önceki harfe bakılır: üstün ya da ötreyse kalın, esreyse ince okunur. Birkaç kelimede iki okuyuş da olur.',
    'Bu kelimedeki ra kalın mı, ince mi? Neden?', ['te29', 'hz35'],
    { focus: [/\u064eر\u0652/, /\u0650ر\u0652/, /\u064fر\u0652/] }),
  rule('yuvarlak-te', 2, 'Yuvarlak te', ['yuvarlak-te'], ['0629'],
    'Kelime sonunda te harfi yuvarlak da yazılır; buna yuvarlak te ya da kapalı ta denir. Kelimede durulursa he gibi ve cezimli okunur.',
    'Kelimenin sonundaki harf hangisi? Kelimeyi geçerek oku.', ['hz49', 'te31']),
  rule('hemze', 2, 'Hemzenin yazılışları', ['hemze'], ['0621', '0624', '0626', '0654', '0640'],
    'Harekeli elife hemze denir. Yerine göre uzun (elif gibi) ya da kısa yazılır. Kısa hemze vavın, noktasız bir dişin ya da iki harf arasındaki çizginin üstünde de yazılır. Elif cezimliyse uzatmaz: her cezimli harf gibi önceki harfe bağlanır.',
    'Hemzeyi bul ve kelimeyi oku.', ['m5125', 'hz65', 'te9', 'te13', 'te23', 'hz90', 'hz92'],
    { hoca: true, focus: [/ء/, /ؤ/, /ئ/, /\u0654/, /ا\u0652/] }),
  rule('med-elif', 2, 'Uzatan elif', ['med-elif'], [],
    'Harekesiz ve cezimsiz elif, kendinden önceki üstünlü harfi bir elif miktarı uzatır. Bu, bir parmağı kaldırma süresi kadardır. İnce harf "e-a" arası, kalın harf "a" sesiyle uzar.',
    'Hangi harf uzuyor? Kelimeyi uzatarak oku.', ['hz51', 'hz52', 'te19']),
  rule('lam-elif', 2, 'Lâm-elif', ['lam-elif'], [],
    'Lâm ile elif yan yana gelince birleşik yazılır. Bu ayrı bir harf değildir, iki harfin birleşmesidir.',
    'Bu şekilde hangi iki harf var? Kelimeyi oku.', ['eb10', 'te6']),
  rule('med-vav', 2, 'Uzatan vav', ['med-vav'], [],
    'Harekesiz vav, kendinden önceki ötreli harfi bir elif miktarı uzatır. İnce harf "u-ü" arası, kalın harf "u" sesiyle uzar.',
    'Hangi harf uzuyor? Kelimeyi uzatarak oku.', ['hz51', 'hz53', 'te19']),
  rule('med-ya', 2, 'Uzatan ye ve çeker', ['med-ya', 'ceker'], ['0656'],
    'Harekesiz ye, kendinden önceki esreli harfi bir elif miktarı uzatır. Uzatan yeden önce genellikle esre yerine çeker yazılır. Çeker, harfin altındaki dik çizgidir; o da harfi bir elif miktarı uzatır.',
    'Çekeri bul. Hangi harf uzuyor? Kelimeyi oku.', ['hz54', 'hz56', 'm590']),
  rule('sedde', 2, 'Şedde', ['sedde'], ['0651'],
    'Şeddeli harf iki kez okunur: ilki cezimli gibi önceki harfe bağlanır, ikincisi kendi harekesiyle okunur. Önceki harfin harekesi uzatılmaz.',
    'Şeddeli harfi iki kez duyurarak oku.', ['hz47', 'te16']),
  rule('iki-ustun', 2, 'Tenvin: iki üstün', ['iki-ustun'], ['064B'],
    'Tenvin, harekenin sonuna "n" sesi ekler; bu ses yazıda harf olarak görünmez. İki üstün ince harfe "en", kalın harfe "an" sesi verir. Yuvarlak te ve hemze dışında elif desteğiyle yazılır.',
    'Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku.', ['hz48', 'hz49', 'te24']),
  rule('iki-esre', 2, 'Tenvin: iki esre', ['iki-esre'], ['064D'],
    'Esreli okuyuşun sonuna "n" sesi ekler. İnce harfe "in" sesi verir; kalın harfte "ın-in" arası bir ses duyulur.',
    'Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku.', ['hz48', 'hz50', 'te24']),
  rule('iki-otre', 2, 'Tenvin: iki ötre', ['iki-otre'], ['064C'],
    'Ötreli okuyuşun sonuna "n" sesi ekler. İnce harfe "un-ün" arası, kalın harfe "un" sesi verir.',
    'Kelimenin sonundaki sesi söyle ve kelimeyi geçerek oku.', ['hz48', 'hz51', 'te24']),
  rule('asar', 2, 'Âsar', ['asar'], ['0670'],
    'Harfin üstündeki küçük dik çizgidir. Harfi bir elif miktarı uzatır; arkasında uzatma harfi olması gerekmez.',
    'Âsarı bul. Hangi harf uzuyor? Kelimeyi oku.', ['hz56', 'te23']),
  rule('vav-ya-elif', 2, 'Vav ve ye şeklinde yazılan elif', ['ya-elif', 'vav-elif'], ['0649'],
    'Uzatan elif bazı kelimelerde vav ya da noktasız ye şeklinde yazılır. Yazı vav ya da yedir, okunuş elif gibi uzatmadır.',
    'Burada vav ya da ye kendi sesiyle mi okunuyor, uzatıyor mu? Kelimeyi oku.', ['hz55', 'eb29']),
  rule('med-isareti', 2, 'Med işareti', ['med-isareti'], ['0653'],
    'Harfin üstündeki yatay işarettir. Bu harf genellikle bir eliften daha uzun okunur. Uzunluğu med çeşidine ve okuma hızına göre değişir; ölçüyü kâriden dinleyerek al.',
    'İşareti bul. Kelimeyi, kârinin uzattığı kadar uzatarak oku.', ['te23', 'ko18', 'hz68'], { hoca: true }),

  rule('okunmayan-bas', 3, 'Okunmayan elif: başta', ['vasil'], [],
    'Harekesiz elif bazı yerlerde yazılır ama okunmaz. Elif lâm takısının elifi, önüne bir harf gelince okunmaz. Örneklerdeki kelimelerin başında da böyledir: ses doğrudan sonraki harfe bağlanır.',
    'Hangi elif okunmuyor? Kelimeyi, önündeki sesle bağlayarak oku.', ['hz60', 'hz61']),
  rule('el-kameri', 3, 'Elif lâm takısı: lâm okunur', ['el-kameri'], [],
    'Kelimenin başındaki elif lâm takısından sonra kamerî harflerden biri gelirse lâm cezimli okunur. Kamerî harfler on dörttür.',
    'Takının lâmı okunuyor mu? Nereden anladın?', ['hz59', 'eb31', 'te38']),
  rule('el-semsi', 3, 'Elif lâm takısı: lâm okunmaz', ['el-semsi'], [],
    'Takıdan sonra şemsî harflerden biri gelirse lâm yazılır ama okunmaz; sonraki harf şeddeli okunur.',
    'Takının lâmı okunuyor mu? Nereden anladın?', ['hz59', 'eb31', 'te37'], { hoca: true }),
  rule('lafzatullah', 3, 'Allah lafzı', ['lafzatullah'], [],
    'Allah lafzındaki şeddeli lâm, önceki harf üstünlü ya da ötreliyse kalın, esreliyse ince okunur.',
    'Lâm burada kalın mı, ince mi? Neden?', ['te28', 'hz35']),
  rule('zamir', 3, 'Zamir', ['zamir'], [],
    'Kelimenin sonuna eklenen he harfidir. Önceki harf harekeliyse bir elif miktarı uzatılır; önceki harf cezimli ya da uzatma harfiyse uzatılmaz. He kelimenin kendi harfiyse zamir değildir.',
    'Zamir uzatılır mı? Önceki harfe bakarak söyle.', ['hz59', 'te27']),
  rule('okunmayan-son', 3, 'Okunmayan elif: sonda', ['okunmayan-elif'], [],
    'Bazı kelimelerin sonunda, vavdan sonra bir elif yazılır. Bu elifin okunuşa etkisi yoktur.',
    'Sondaki elif okunuyor mu? Kelimeyi oku.', ['hz60', 'hz61', 'eb33']),
  rule('med-kasr', 3, 'Med ve kasr kelimeleri', ['med-kelimesi', 'kasr'], ['08D2', '08D1'],
    'Bazı kelimelerde harfin altında küçük "med" ya da "kasr" yazısı bulunur. Med, o harfin uzatılacağını; kasr, uzatılmayacağını gösterir. Uygulamada med içi dolu, kasr içi boş halkayla görünür.',
    'Altında işaret olan harf uzar mı, uzamaz mı?', ['hz60', 'te23']),
  rule('tenvin-gecis', 3, 'Tenvinden sonra geçiş', ['tenvin-gecis'], ['08D9'],
    'Tenvinli kelimeden sonra cezimli ya da şeddeli harf gelirse tenvin tek harekeye iner, araya esreli bir nun eklenerek geçilir. Bu nun satırın altında küçük yazılır.',
    'Küçük nunu bul ve iki kelimeyi bağlayarak oku.', ['te30']),
  rule('vakf', 3, 'Kelimede durmak', ['vakf'], [],
    'Durulan kelimenin son harekesi, iki esresi ya da iki ötresi cezme döner. İki üstün tek üstüne döner. Yuvarlak te, cezimli he olur. Son harf harekeli vav ya da ye ise harekesi okunmadan durulur. Kelime uzatma harfiyle bitiyorsa yazıldığı gibi durulur.',
    'Bu kelimede dur: son harf nasıl okunur?', ['te31'],
    { hoca: true, focus: [/[^ویةه][\u064e\u064f\u0650]$/, /\u064bا?$/, /[\u064c\u064d]$/, /ة\p{M}+$/u, /[وی]\u064e$/, /[^\u064b][اوی]$/] }),
  rule('durak-dur', 3, 'Durak işaretleri: durmanın öne çıktığı yerler', ['secavend-dur'], ['06D8', '0615', '06DA', '08DE', '08D6'],
    'Mim: mutlaka durulur, geçilirse anlam bozulabilir. Tı, cim ve kıf: durmak da geçmek de caizdir, durmak daha iyidir. Ayn: geçmek caizdir, durmak daha iyidir.',
    'İşareti oku: durmak mı daha iyi, geçmek mi?', ['te40'], { hoca: true }),
  rule('durak-gec', 3, 'Durak işaretleri: geçmenin öne çıktığı yerler', ['secavend-gec'], ['0617', '08D5', '08D7', '06D9'],
    'Ze, sad ve kaf: durmak caizdir, geçmek daha iyidir. Lâm-elif: ayet sonu dışında durulmaz; nefes yetmeyip durulursa önceki uygun kelimeden yeniden başlanır.',
    'İşareti oku: durmak mı daha iyi, geçmek mi?', ['te40'], { hoca: true }),
  rule('durak-uc-nokta', 3, 'Durak işaretleri: karşılıklı üç nokta', ['secavend-uc'], ['06DB'],
    'Üç nokta art arda iki yerde bulunur. Birinde durulur, öbüründe durulmaz.',
    'İlk üç noktada durduysan ikincide ne yaparsın?', ['te40']),
  rule('mukattaa', 3, 'Hurûf-ı mukattaa', ['mukattaa'], [],
    'Yirmi dokuz surenin başında, kelime oluşturmayan harfler bulunur. Harekesiz yazılır ve harflerin adlarıyla tek tek okunur.',
    'Harfleri adlarıyla, kârinin uzattığı gibi oku.', ['hz61', 'hz62', 'te30']),
]

/** Birkaç yerde geçen işaretler: ders değil, "nadir işaretler" sayfası. */
export const RARE = [
  { id: 'nadir-sekte', marks: ['06DC'], title: 'Sekte', body: 'Nefes almadan sesi kesmektir.', source: ['te39'] },
  { id: 'nadir-sin', marks: ['06E3'], title: 'Sad yerine sin', body: 'Kelimedeki sad harfinin sin olarak okunacağını gösterir.', source: ['te39'] },
  { id: 'nadir-imale', marks: ['06EA'], title: 'İmale', body: 'Ra harfinin üstünü esreye yaklaştırılarak okunur.', source: ['te39'] },
  { id: 'nadir-ismam', marks: ['06EB'], title: 'İşmam', body: 'Nun okunurken dudaklar öne doğru büzülür.', source: ['te39'] },
  { id: 'nadir-teshil', marks: ['06EC'], title: 'Teshil', body: 'İkinci hemze yumuşatılarak okunur.', source: ['te39'] },
  { id: 'nadir-mim', marks: ['06ED'], title: 'Küçük mim', body: 'Burada cezimli be, sonraki mime katılarak okunur (idğam mütecaniseyn).', source: ['te37'], hoca: true },
  { id: 'nadir-hemze', marks: ['0623'], title: 'Elif üstünde hemze', body: 'Elifin üstüne ayrıca yazılan kısa hemzedir; hemze olarak okunur.', source: ['m5125'], hoca: true },
  { id: 'nadir-ye', marks: ['064A'], title: 'Sonda noktalı ye', body: 'Ye harfinin sonda iki noktasıyla yazılmış biçimidir.', source: ['eb9'], hoca: true },
]
/** Okunuşu olmayan karakterler. */
export const TECHNICAL = { '0020': 'boşluk', '200C': 'yalnızca harflerin çizimini ayırır, görünmez' }

/** Ra 2. grupta harekeli gelir; kalın ve ince okunuşu o gün söylenir. */
export const GROUP_NOTES = { 2: { body: 'Ra üstün ve ötreyle kalın, esreyle ince okunur.', source: ['hz35', 'te29'] } }

/** Çıkış yerleri: hz34. Kalın, peltek ve boğaz harfleri: hz35, te7. */
export const LETTERS = {
  ا: 'boğazın göğse bitişen kısmı', ب: 'dudaklar kuvvetle kapanır', ت: 'dil ucu, üst ön dişlerin dipleri',
  ث: 'dil ucu, ön dişlerin uçları; dil dişlerin arasından hafif görünür', ج: 'dil ortası, üst damağın ortasına kuvvetle basıp çekilir',
  ح: 'boğazın ortası, içeriden hafifçe sıkılır', خ: 'boğazın ağza yakın kısmı; dil kökü yükselir, hırıltılı',
  د: 'dil ucu, üst ön dişlerin dipleri', ذ: 'dil ucu, ön dişlerin uçları; dil dişlerin arasından hafif görünür',
  ر: 'dil ucu, üst ön dişlerin üstündeki damak', ز: 'dil ucu, alt ön dişlerin iç yüzeyi', س: 'dil ucu, alt ön dişlerin iç yüzeyi',
  ش: 'dilin ortası, üst damağın ortası', ص: 'dil ucu, alt ön dişlerin iç yüzeyi', ض: 'dil kenarı, üst azı dişler',
  ط: 'dil ucu, üst ön dişlerin dipleri', ظ: 'dil ucu, üst ön dişlerin uçları', ع: 'boğazın ortası, hafifçe sıkılır',
  غ: 'boğazın ağza en yakın kısmı', ف: 'üst ön dişlerin uçları, alt dudağın içi', ق: 'dil kökü ve karşısındaki üst damak',
  ك: 'dil kökü ve küçük dilin önü', ل: 'dilin iki kenarı ve ucu, üst damak', م: 'dudaklar normal kapanır',
  ن: 'dil ucu, iki üst ön dişin eti', و: 'dudaklar öne büzülür, ortada küçük bir boşluk kalır', ه: 'boğazın göğse bitiştiği yer',
  ی: 'dilin ortası, üst damağın ortası',
}
export const TRAITS = { kalın: 'خصضطظغق', peltek: 'ثذظ', boğaz: 'احخعغه' }
