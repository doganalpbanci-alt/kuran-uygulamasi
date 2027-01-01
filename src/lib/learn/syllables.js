/**
 * Türkiye yazımlı tek kelimenin heceleri, işaretlerden hesaplanır. Dayanağı
 * müfredatın cezim, şedde, uzatma ve tenvin kurallarıdır: harekeli harf heceyi
 * başlatır; cezimli harf, şeddenin ilk sesi ve uzatma harfi önceki heceye katılır.
 *
 * Kelime bu kurallarla tam açıklanamıyorsa (okunmayan elif, tanınmayan işaret,
 * harekesiz harf…) null döner; o kelime hecelenmez ve otomatik sorulmaz.
 * Hesap metni değiştirmez, yalnızca konum verir.
 */
const FATHA = "\u064e";
const DAMMA = "\u064f";
const KASRA = "\u0650";
const DAGGER = "\u0670"; // âsar
const CEKER = "\u0656";
const SUKUN = "\u0652";
const SHADDA = "\u0651";
const MADDA = "\u0653";
const HAMZA_ABOVE = "\u0654";
const TATWEEL = "\u0640";
const FATHATAN = "\u064b";
const TENVIN = FATHATAN + "\u064c\u064d";
const VOWELS = FATHA + DAMMA + KASRA + DAGGER + CEKER + TENVIN;
const KNOWN_MARKS = VOWELS + SUKUN + SHADDA + MADDA + HAMZA_ABOVE;

const ALEF = "\u0627";
const WAW = "\u0648";
const YA = "\u06cc\u0649"; // noktalı ve noktasız yazılan ye
const TA_MARBUTA = "\u0629";
const HAMZAS = "\u0621\u0624\u0626";
const LETTERS =
  "\u0628\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063a\u0641\u0642\u0643\u0644\u0645\u0646\u0647" +
  ALEF + WAW + YA + TA_MARBUTA + HAMZAS;

/** Harfler ve taşıdıkları işaretler; tanınmayan tek karakter varsa null. */
function parse(text) {
  const letters = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (LETTERS.includes(c) || c === TATWEEL) letters.push({ ch: c, marks: "", start: i, end: i + 1 });
    else if (KNOWN_MARKS.includes(c) && letters.length) {
      const last = letters.at(-1);
      if (last.marks.includes(c)) return null;
      last.marks += c;
      last.end = i + 1;
    } else return null;
  }
  for (const l of letters) {
    const vowels = [...l.marks].filter((m) => VOWELS.includes(m));
    l.vowel = vowels[0] ?? null;
    l.sukun = l.marks.includes(SUKUN);
    l.shadda = l.marks.includes(SHADDA);
    l.madda = l.marks.includes(MADDA);
    if (vowels.length > 1 || (l.sukun && (l.vowel || l.shadda)) || (l.shadda && !l.vowel)) return null;
    // Çizgi yalnızca üstündeki hemzeyle harf sayılır; başka harfin üstündeki hemze derslerde yoktur.
    if (l.marks.includes(HAMZA_ABOVE) !== (l.ch === TATWEEL)) return null;
    l.bare = !l.vowel && !l.sukun && !l.shadda;
    l.hamza =
      HAMZAS.includes(l.ch) || l.ch === TATWEEL || (l.ch === ALEF && !l.bare);
  }
  return letters;
}

/**
 * { letters, syllables } ya da null.
 * letters[i]: { ch, marks, start, end, vowel, sukun, shadda, madda, hamza, bare,
 *   long: uzuyor mu, by: uzatan ("elif" | "vav" | "ye" | "ceker" | "asar"),
 *   carrier: uzatma harfinin sırası }
 * syllables: [{ start, end, from, to }]; `from`-`to` harf sıraları. Şeddeli harf hem
 * önceki hecenin son, hem kendi hecesinin ilk harfidir: aralıklar orada örtüşür.
 */
export function analyze(text) {
  const letters = text ? parse(text) : null;
  if (!letters) return null;
  const syllables = [];
  let closed = true; // Açık hece yokken cezim ya da şedde gelemez.

  for (const [k, l] of letters.entries()) {
    const prev = letters[k - 1];
    const next = letters[k + 1];
    const current = syllables.at(-1);
    if (l.bare) {
      if (!prev?.vowel) return null;
      if (l.ch === ALEF && prev.vowel === FATHATAN) {
        // İki üstünün elif desteği; kaynağa göre yuvarlak te ve hemzede bulunmaz.
        if (next || l.madda || prev.hamza || prev.ch === TA_MARBUTA) return null;
        current.to = k;
        continue;
      }
      const by =
        l.ch === ALEF && prev.vowel === FATHA ? "elif"
        : l.ch === WAW && prev.vowel === DAMMA ? "vav"
        : YA.includes(l.ch) && prev.vowel === KASRA ? "ye"
        : YA.includes(l.ch) && prev.vowel === CEKER ? "ceker"
        : (l.ch === WAW || YA.includes(l.ch)) && prev.vowel === DAGGER ? "asar"
        : null;
      // Üstünlü vavdan sonra, kelime sonundaki elif okunmuyor olabilir (ör. 2:237:18).
      if (!by || (by === "elif" && prev.ch === WAW && !next)) return null;
      Object.assign(prev, { long: true, by, carrier: k });
      current.to = k;
      continue;
    }
    // Uzun sesten sonra cezim ya da şedde: med işareti yoksa elif okunmuyor olabilir.
    if (l.sukun || l.shadda) {
      if (closed) return null;
      const before = prev.bare ? letters[k - 2] : prev;
      if (before.long && !before.madda && !(prev.bare && prev.madda)) return null;
      if (l.sukun && ((l.ch === WAW || YA.includes(l.ch)) && prev.vowel !== FATHA)) return null;
      current.to = k;
      closed = true;
    }
    if (l.vowel) {
      if (syllables.length && TENVIN.includes(letters[current.from].vowel)) return null;
      if (l.vowel === DAGGER || l.vowel === CEKER) Object.assign(l, { long: true, by: l.vowel === DAGGER ? "asar" : "ceker" });
      syllables.push({ from: k, to: k });
      closed = TENVIN.includes(l.vowel);
    }
  }
  // Med işareti yalnızca uzayan harfte ya da onu uzatan harfte durur.
  const carriers = new Set(letters.map((l) => l.carrier));
  if (letters.some((l, k) => l.madda && !l.long && !carriers.has(k))) return null;
  for (const s of syllables) Object.assign(s, { start: letters[s.from].start, end: letters[s.to].end });
  return { letters, syllables };
}

const KALIN = "خصضطظغق";

/** Kelimedeki ra'ların okunuşu: "kalin" | "ince"; ra yoksa, karışıksa ya da kesin değilse null. */
export function raSound(analysis) {
  if (!analysis) return null;
  const { letters } = analysis;
  const sounds = new Set();
  for (const [k, l] of letters.entries()) {
    if (l.ch !== "ر") continue;
    let vowel = l.vowel;
    if (l.sukun) {
      const prev = letters[k - 1];
      vowel = prev.vowel;
      if (!vowel) return null;
      // Baştaki esre geçici olabilir; arkadaki kalın harf de okunuşu değiştirebilir.
      if (vowel === KASRA && (k === 1 || KALIN.includes(letters[k + 1]?.ch ?? " "))) return null;
    }
    sounds.add((KASRA + CEKER + "\u064d").includes(vowel) ? "ince" : "kalin");
  }
  return sounds.size === 1 ? [...sounds][0] : null;
}

/** Cezimli ق ط ب ج د: okuyuşu kâriden taklit edilir, kuralı 10. oturumdadır. */
export const echoLetters = (text) =>
  [...new Set([...text.matchAll(/([قطبجد])(?=\p{M}*\u0652)/gu)].map((m) => m[1]))];
