/**
 * Kural derslerinin testlerinde kullanılan uydurma kelimeler. Metin paketi depoya
 * girmediği için gerçek örneklerin yerine, seyrek harflerden kurulu anlamsız diziler konur.
 */
const LETTERS = ['\u062b', '\u0638', '\u0636', '\u063a'] // se, zı, dad, ğayn
const [A, I, U, SUKUN, SHADDA] = ['\u064e', '\u0650', '\u064f', '\u0652', '\u0651']
const [ALEF, WAW, YA, LAM, RA] = ['\u0627', '\u0648', '\u06cc', '\u0644', '\u0631']
const [HE, TE, FULL, EMPTY, NUN, DOTS] = ['\u0647', '\u0629', '\u08d2', '\u08d1', '\u08d9', '\u06db']
const [MIM, CIM, ZE, LA] = ['\u06d8', '\u06da', '\u0617', '\u06d9']
const [AN, IN, UN, CEKER, ASAR, MED] = ['\u064b', '\u064d', '\u064c', '\u0656', '\u0670', '\u0653']

/** a, b: iki seyrek harf; n: sıra. */
const SHAPES = {
  cezm: (a, b) => a + A + b + SUKUN,
  ra: (a, b, n) => (n % 2 ? a + A + b + I + RA + SUKUN : a + A + RA + SUKUN + b + A),
  'yuvarlak-te': (a, b) => a + A + b + A + '\u0629' + U,
  hemze: (a, b) => a + U + '\u0624' + SUKUN + b + A,
  'med-elif': (a, b) => a + A + ALEF + b + I,
  'lam-elif': (a, b) => a + A + b + I + LAM + A + ALEF,
  'med-vav': (a, b) => a + U + WAW + b + A,
  'med-ya': (a, b) => a + CEKER + YA + b + A,
  sedde: (a, b) => a + A + b + SHADDA + A,
  'iki-ustun': (a, b) => a + A + b + AN + ALEF,
  'iki-esre': (a, b) => a + A + b + IN,
  'iki-otre': (a, b) => a + A + b + UN,
  asar: (a, b) => a + ASAR + b + A,
  'vav-ya-elif': (a, b) => a + A + b + ASAR + '\u0649',
  'med-isareti': (a, b) => a + A + MED + ALEF + b + A,
  'okunmayan-bas': (a, b) => a + A + ALEF + b + SUKUN + a + A,
  'el-kameri': (a, b) => ALEF + A + LAM + SUKUN + a + A + b + I,
  'el-semsi': (a, b) => ALEF + A + LAM + a + SHADDA + A + b + I,
  lafzatullah: (a, b, n) => a + (n % 2 ? I : A) + ALEF + LAM + LAM + SHADDA + A + b + I,
  zamir: (a, b, n) => a + A + b + (n % 2 ? SUKUN : A) + HE + U,
  'okunmayan-son': (a, b) => a + A + b + U + WAW + ALEF,
  'med-kasr': (a, b, n) => a + A + '\u0624' + U + (n % 2 ? FULL : EMPTY) + b + A,
  'tenvin-gecis': (a, b) => a + A + b + UN + NUN,
  vakf: (a, b, n) => a + A + b + [U, AN + ALEF, A + TE + U, U + WAW][n % 4],
  'durak-dur': (a, b, n) => a + A + b + U + (n % 2 ? MIM : CIM),
  'durak-gec': (a, b, n) => a + A + b + U + (n % 2 ? LA : ZE),
  'durak-uc-nokta': (a, b) => a + A + b + U + DOTS,
  mukattaa: (a, b) => a + MED + b + MED,
}

/** Kuralın `n`. uydurma kelimesi. */
export function ruleWord(rule, n) {
  const a = LETTERS[n % 4]
  const b = LETTERS[(n + 1 + (Math.floor(n / 4) % 3)) % 4]
  return SHAPES[rule](a, b, n)
}

/** Araya karışan sorular önceki kuralın kelimeleridir. */
const CONTRAST = { 'el-semsi': 'el-kameri', 'durak-gec': 'durak-dur' }
/** Tenvinden geçişte yanında gösterilen kelime: okunmayan elifle başlar. */
const AFTER_TENVIN = ALEF + LETTERS[0] + SUKUN + LETTERS[1] + A

/** Kural örneklerinin ve kurala bağlı okuma kelimelerinin uydurma metinleri: [[adres, metin]]. */
export function ruleWords(items) {
  const own = items.filter((it) => it.type === 'kural').flatMap((rule) => {
    const name = rule.id.replace('kural-', '')
    const readings = items.filter((it) => it.type === 'kelime' && it.needs.includes(rule.id)).map((it) => it.ref)
    return [
      ...[...rule.examples, ...readings].map((ref, n) => [ref, ruleWord(name, n)]),
      ...(rule.contrast ?? []).map((ref, n) => [ref, ruleWord(CONTRAST[name], n)]),
    ]
  })
  const beside = own.filter(([, text]) => text.includes(NUN)).map(([ref]) => [ref.replace(/\d+$/, (w) => Number(w) + 1), AFTER_TENVIN])
  return [...beside, ...own]
}
