/**
 * Genel kurala girmeyen okunuş farkları. Her satır yalnızca o ayetteki
 * gösterilen farkı kabul eder; aynı ayette başka bir fark yine hatadır.
 * "why", iki metnin kendi işaretlerine dayanır; okuma kuralı anlatmaz.
 * diff: "Türkiye sesi / Medine sesi" (bkz. arabic.mjs show()).
 */
const ELIF_06E0 = 'Medine metni sondaki elife U+06E0 (geçerken okunmaz) işareti koyar; Türkiye metninde elif işaretsizdir.'
const ELIF_06DF = 'Medine metni araya yazılan elife U+06DF (okunmaz) işareti koyar; Türkiye metninde elif işaretsizdir.'

export const EXPLAINED = {
  '2:72': { diff: ['رa / رa:', 'ء / -'], why: 'Aynı hemze: Türkiye metni ayrı ء, Medine metni râ üzerinde U+0654 olarak yazar.' },
  '11:41': { diff: ['رa: / ر:'], why: 'İki metin de râ altına U+06EA işareti koyar; Türkiye metni ayrıca üstün ve küçük elif yazar.' },
  '12:87': { diff: ['تa: / تa', 'يa: / يa'], why: ELIF_06DF },
  '13:31': { diff: ['يa: / يa'], why: ELIF_06DF },
  '17:7': { diff: ['سu / سu:'], why: 'Medine metni uzatmayı küçük vavla (U+06E5), Türkiye metni ötreli sîn üstündeki med işaretiyle (U+0653) gösterir.' },
  '18:1': { diff: ['جaN / جa:'], why: 'Türkiye metni tenvini ve üstünde sekte sînini (U+06DC) yazar; bu Medine metni tenvinsiz elifle yazar.' },
  '18:23': { diff: ['شa: / شa'], why: ELIF_06DF },
  '33:10': { diff: ['نa: / نa'], why: ELIF_06E0 },
  '33:66': { diff: ['لa: / لa'], why: ELIF_06E0 },
  '33:67': { diff: ['لa: / لa'], why: ELIF_06E0 },
  '41:44': { diff: ['ءa / ءa:', 'ءa / -'], why: 'İki metin de ikinci elife U+06EC işareti koyar; Türkiye metni elife ayrıca üstün yazar.' },
  '46:4': { diff: ['ءi: / ء'], why: 'Durak işaretinden sonra Türkiye metni kelimeyi başlangıç okunuşuyla (اٖیتُونٖی) yazar; Medine metni ٱئْ yazar.' },
  '63:10': { diff: ['- / ن'], why: 'Türkiye metni bitişik (مِمَّا), Medine metni ayrı (مِن مَّا) yazar; şedde ikisinde de vardır.' },
  '68:6': { diff: ['ءa / ءa:'], why: 'Medine metni iki yâ (أَييِّ), Türkiye metni şeddeli tek yâ yazar.' },
  '72:16': { diff: ['ن / -', 'لa / لّa'], why: 'Türkiye metni ayrı (اَنْ لَوِ), Medine metni birleşik ve şeddeli (أَلَّوِ) yazar.' },
  '76:15': { diff: ['رa: / رa'], why: ELIF_06E0 },
}

const SMALL_YEH = 'Medine metni satır üstünde küçük yâ, Türkiye metni tam yâ harfi yazar.'
const YEH_UNDER = 'Medine metni yalnızca küçük elif, Türkiye metni küçük elifin yanında yâ harfi de yazar.'
const ALEF_FOR_YEH = 'Medine metni uzatmayı yâ harfiyle, Türkiye metni elifle yazar.'
const WAW_SEAT = 'Sondaki hemze iki metinde farklı harfle (biri vavlı, biri vavsız) yazılır.'

/**
 * Elif dışında harf farkı olan ayetler. Hepsinin okunuşu yukarıdaki kurallarla
 * ayrıca karşılaştırılır; burada farkın hangi harften geldiği yazılıdır.
 */
export const LETTER_DIFFERENCES = Object.fromEntries(
  [
    ['2:124 2:125 2:126 2:127 2:130 2:132 2:133 2:135 2:136 2:140 2:258 2:260', SMALL_YEH],
    ['25:49 46:33 75:40 27:36 106:2', SMALL_YEH],
    ['2:273 20:122 47:30 55:41 68:50 91:13 91:15', YEH_UNDER],
    ['2:98 18:63 19:30 55:54', ALEF_FOR_YEH],
    ['5:18 20:76 39:34', WAW_SEAT],
    ['7:145 21:37', 'Medine metni fazladan, U+06DF (okunmaz) işaretli bir vav yazar.'],
    ['14:5 51:47 68:6', 'Medine metni iki yâ, Türkiye metni tek yâ yazar.'],
    ['21:88', 'Medine metni ikinci nûnu küçük nûnla (U+06E8), Türkiye metni tam harfle yazar.'],
    ['37:52', 'Medine metni ikinci hemzeyi satırda, Türkiye metni yâ dişi üzerinde yazar.'],
    ['63:10 72:16', 'Bir metin iki kelimeyi birleşik, diğeri ayrı yazar.'],
  ].flatMap(([keys, why]) => keys.split(' ').map((k) => [k, why])),
)
