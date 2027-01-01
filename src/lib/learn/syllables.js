/**
 * Türkiye yazımlı kelimenin heceleri, işaretlerden hesaplanır. Dayanağı
 * müfredatın kurallarıdır: harekeli harf heceyi başlatır; cezimli harf, şeddenin ilk
 * sesi ve uzatma harfi önceki heceye katılır; okunmayan elif ile takının okunmayan
 * lâmı ses vermez; tenvinden geçişte küçük nun yeni hece başlatır.
 *
 * Metin iki kelime de olabilir: yalnızca ikincisi okunmayan elifle başlıyorsa ve
 * aralarında durak işareti yoksa. Öbür geçişlerde ses değişebildiği için susulur.
 *
 * Kelime bu kurallarla tam açıklanamıyorsa (tanınmayan işaret, harekesiz harf…)
 * null döner; o kelime hecelenmez ve otomatik sorulmaz. Hesap metni değiştirmez,
 * yalnızca konum verir.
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
const KASR = "\u08d1"; // uzatılmaz
const MED = "\u08d2"; // uzatılır
const PASS = "\u08d9"; // tenvinden geçişteki küçük nun
export const PAUSES = "\u0615\u0617\u06d8\u06d9\u06da\u06db\u08d5\u08d6\u08d7\u08de";
const KNOWN_MARKS = VOWELS + SUKUN + SHADDA + MADDA + HAMZA_ABOVE + KASR + MED + PASS + PAUSES;

const ALEF = "\u0627";
const WAW = "\u0648";
const LAM = "\u0644";
const YA = "\u06cc\u0649"; // noktalı ve noktasız yazılan ye
const TA_MARBUTA = "\u0629";
const HAMZAS = "\u0621\u0624\u0626";
const LETTERS =
  "\u0628\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063a\u0641\u0642\u0643\u0644\u0645\u0646\u0647" +
  ALEF + WAW + YA + TA_MARBUTA + HAMZAS;

/** Harfler ve taşıdıkları işaretler; tanınmayan tek karakter varsa null. */
export function readLetters(text) {
  const letters = [];
  let first = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === " ") first = true;
    else if (LETTERS.includes(c) || c === TATWEEL) {
      letters.push({ ch: c, marks: "", start: i, end: i + 1, first });
      first = false;
    } else if (KNOWN_MARKS.includes(c) && letters.length && !first) {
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
    l.kasr = l.marks.includes(KASR);
    l.med = l.marks.includes(MED);
    l.pass = l.marks.includes(PASS);
    l.pause = [...l.marks].some((m) => PAUSES.includes(m));
    if (vowels.length > 1 || (l.sukun && (l.vowel || l.shadda)) || (l.kasr && l.med)) return null;
    // Çizgi yalnızca üstündeki hemzeyle harf sayılır; başka harfin üstündeki hemze derslerde yoktur.
    if (l.marks.includes(HAMZA_ABOVE) !== (l.ch === TATWEEL)) return null;
    l.bare = !l.vowel && !l.sukun && !l.shadda;
    l.hamza =
      HAMZAS.includes(l.ch) || l.ch === TATWEEL || (l.ch === ALEF && !l.bare);
  }
  for (const [k, l] of letters.entries()) l.silent = silence(letters, k);
  return letters;
}

/**
 * Yazılan ama okunmayan harf: "vasil" (baştaki elif), "lam" (takının lâmı),
 * "son" (sondaki elif), "kasr" (uzatmayan elif ya da vav); okunuyorsa null.
 */
function silence(letters, k) {
  const l = letters[k];
  if (!l.bare) return null;
  const prev = l.first ? null : letters[k - 1];
  const next = letters[k + 1]?.first ? null : letters[k + 1];
  if (l.kasr) return l.ch === ALEF || l.ch === WAW ? "kasr" : null;
  // Uzatmadan sonra aynı kelimede cezim ya da şedde gelirse med işareti yazılır; işaret yoksa elif okunmaz.
  const meets = (x) => x && (x.sukun || x.shadda || (x.ch === LAM && x.bare));
  if (l.ch === ALEF) {
    if (!prev) return meets(next) ? "vasil" : null;
    if (prev.vowel === FATHATAN) return null;
    if (next) return meets(next) && ![prev, l, next].some((x) => x.madda) ? "vasil" : null;
    if (prev.ch === WAW && (prev.sukun || (prev.bare && !prev.silent))) return "son";
    return prev.vowel === DAMMA && (prev.kasr || prev.med) ? "son" : null;
  }
  // Takının lâmı: önünde elif, arkasında şeddeli harf.
  if (l.ch === LAM && prev?.ch === ALEF && (prev.silent === "vasil" || (prev.first && prev.vowel)) && next?.shadda) return "lam";
  return null;
}

/**
 * { letters, syllables } ya da null.
 * letters[i]: { ch, marks, start, end, first, vowel, sukun, shadda, madda, kasr, med, pause, hamza, bare, silent,
 *   long: uzuyor mu, by: uzatan ("elif" | "vav" | "ye" | "ceker" | "asar" | "med" | "zamir"),
 *   carrier: uzatma harfinin sırası }
 * syllables: [{ start, end, from, to }]; `from`-`to` harf sıraları. Şeddeli harf hem
 * önceki hecenin son, hem kendi hecesinin ilk harfidir: aralıklar orada örtüşür.
 * Tenvinden geçişte eklenen nunun hecesi (`nun`) tenvinli harften başlar; `paint` rengin başladığı yerdir.
 */
export function analyze(text) {
  const letters = text ? readLetters(text) : null;
  if (!letters?.length) return null;
  const syllables = [];
  let closed = true; // Açık hece yokken cezim ya da şedde gelemez.
  const vowelOf = (s) => (s.nun ? { vowel: KASRA } : letters[s.from]);

  for (const [k, l] of letters.entries()) {
    const prev = letters[k - 1];
    const next = letters[k + 1]?.first ? undefined : letters[k + 1];
    const current = syllables.at(-1);
    if (l.shadda && !l.vowel) return null;
    if (l.pass && (next || !letters[k + 1])) return null;
    if (l.first && k > 0) {
      // Kelimeler arasında yalnızca okunmayan elife geçiş hesaplanır.
      if (l.silent !== "vasil" || prev.pause) return null;
      const last = prev.bare && prev.ch === ALEF ? letters[k - 2] : prev;
      if (prev.pass || last.pass) {
        if (!TENVIN.includes(last.vowel) || current.from !== letters.indexOf(last)) return null;
        syllables.push({ from: current.from, to: k, nun: true, paint: l.start });
        closed = false;
        continue;
      }
      if (!prev.vowel || TENVIN.includes(prev.vowel) || prev.long || closed) return null;
    }
    if (l.silent) {
      // Hece açılmadan gelen okunmayan elifin önündeki ses burada görünmüyor.
      if (!current || (l.silent === "vasil" && closed)) return null;
      current.to = k;
      continue;
    }
    if (l.bare) {
      if (!prev?.vowel || l.first) return null;
      if (l.ch === ALEF && prev.vowel === FATHATAN) {
        // İki üstünün elif desteği; kaynağa göre yuvarlak te ve hemzede bulunmaz.
        if (next || l.madda || prev.hamza || prev.ch === TA_MARBUTA) return null;
        current.to = k;
        continue;
      }
      if (prev.kasr || prev.med) return null;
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
    if (l.sukun || l.shadda) {
      if (closed) return null;
      // Uzun sesten sonra cezim ya da şedde med işareti ister; yoksa uzatma okunmuyor olabilir.
      const before = vowelOf(current);
      if (before.long && !before.madda && !letters[before.carrier]?.madda) return null;
      if (l.sukun && (l.ch === WAW || YA.includes(l.ch)) && (before.vowel !== FATHA || before.long)) return null;
      current.to = k;
      closed = true;
    }
    if (l.vowel) {
      if (syllables.length && !l.first && TENVIN.includes(vowelOf(current).vowel)) return null;
      if (l.med && l.vowel !== DAMMA && l.vowel !== CEKER) return null;
      if (l.vowel === DAGGER || l.vowel === CEKER || l.med) Object.assign(l, { long: true, by: l.vowel === DAGGER ? "asar" : l.med ? "med" : "ceker" });
      if (l.kasr && l.long) return null;
      syllables.push({ from: k, to: k });
      closed = TENVIN.includes(l.vowel);
    }
  }
  if (!syllables.length) return null;
  // Önceki harf harekeliyse sondaki zamir uzar; üstündeki med işareti bunu gösterir (ör. 2:245:9).
  letters.forEach((l, k) => {
    const last = !letters[k + 1] || letters[k + 1].first;
    if (last && l.ch === "ه" && l.vowel === DAMMA && l.madda && letters[k - 1]?.vowel && !letters[k - 1].long) Object.assign(l, { long: true, by: "zamir" });
  });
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
  const { letters, syllables } = analysis;
  const sounds = new Set();
  for (const [k, l] of letters.entries()) {
    if (l.ch !== "ر") continue;
    let vowel = l.vowel;
    if (l.sukun) {
      const syllable = syllables.find((s) => s.to === k);
      const before = letters[syllable.from];
      if (syllable.nun || before.long) return null;
      vowel = before.vowel;
      // Baştaki ya da okunmayan elifin önündeki esre geçici olabilir; arkadaki kalın harf de okunuşu değiştirebilir.
      if (vowel === KASRA && (before.first || syllable.from !== k - 1 || KALIN.includes(letters[k + 1]?.ch ?? " "))) return null;
    }
    sounds.add((KASRA + CEKER + "\u064d").includes(vowel) ? "ince" : "kalin");
  }
  return sounds.size === 1 ? [...sounds][0] : null;
}

/** Cezimli ق ط ب ج د: okuyuşu kâriden taklit edilir, kuralı 10. oturumdadır. */
export const echoLetters = (text) =>
  [...new Set([...text.matchAll(/([قطبجد])(?=\p{M}*\u0652)/gu)].map((m) => m[1]))];

/**
 * Kelimede durunca sonu nasıl okunur (müfredattaki "Kelimede durmak" kuralı):
 *   "cezim" — son hareke, iki esre ya da iki ötre cezme döner; "ustun" — iki üstün tek üstüne döner;
 *   "he" — yuvarlak te cezimli he olur; "aynen" — uzatma harfiyle biter, yazıldığı gibi durulur;
 *   "harekesiz" — son harekeli vav ya da ye, harekesi okunmadan durulur.
 * Kuralın söylemediği sonlarda (âsar, çeker, zaten cezimli ya da şeddeli harf…) null.
 */
export function stopSound(text) {
  const letters = text ? readLetters(text) : null;
  const last = letters?.at(-1);
  if (!last || last.first || last.pass || last.kasr || last.med) return null;
  const before = letters.at(-2);
  if (last.ch === TA_MARBUTA) return last.vowel && last.vowel !== DAGGER && last.vowel !== CEKER ? "he" : null;
  if (last.bare) {
    if (last.ch === ALEF && before.vowel === FATHATAN) return "ustun";
    if (last.silent === "son") return before.bare && analyze(text) ? "aynen" : null;
    return analyze(text)?.letters.some((l) => l.carrier === letters.length - 1) ? "aynen" : null;
  }
  // Kural şeddeli son harfi anlatmaz (ör. 111:1:5).
  if (!last.vowel || last.shadda || last.vowel === DAGGER || last.vowel === CEKER) return null;
  if (last.ch === WAW || YA.includes(last.ch)) {
    return (FATHA + DAMMA + KASRA).includes(last.vowel) ? "harekesiz" : null;
  }
  return last.vowel === FATHATAN ? "ustun" : "cezim";
}

/** Durunca cezimlenen son harf kalkale harfiyse o harf; değilse null. */
export const stopEcho = (text) =>
  stopSound(text) === "cezim" && "قطبجد".includes(readLetters(text).at(-1).ch) ? readLetters(text).at(-1).ch : null;
