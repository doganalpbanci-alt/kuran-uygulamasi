import { parseRef, wordText } from "./content.js";
import { SETTINGS } from "./settings.js";
import { PAUSES, analyze, raSound, readLetters, stopSound } from "./syllables.js";

/**
 * 2. ve 3. basamağın kural dersleri: hangi kelime nerede gösterilir, kuralın işareti
 * kelimenin neresinde, sorunun yanıtı hesaplanabiliyor mu? Kural metni burada
 * yazılmaz; müfredattan gelir.
 */

/** Tanıtımda gösterilen örnekler; bunlar hiçbir soruda çıkmaz. */
export const introExamples = (item) => item.examples.slice(0, SETTINGS.ruleIntroWords);

/**
 * Sorulan kelimeler, sırasıyla. Yanıtı kuralın bütün örneklerinde aynı olan derslerde (ör. lâm okunmaz)
 * önceki dersin yeni kelimeleri (`contrast`) araya karışır; yoksa yanıt okumadan bilinirdi. Yerleri yalnızca
 * sıralarına bağlıdır: sona örnek eklenince önceki soruların yeri değişmez.
 */
const GAPS = [2, 1, 3, 1, 4, 2];
const merged = new WeakMap();
function questionExamples(item) {
  const own = item.examples.slice(SETTINGS.ruleIntroWords);
  if (!item.contrast) return own;
  if (!merged.has(item)) {
    const list = [];
    let next = 0;
    item.contrast.forEach((ref, i) => {
      const gap = GAPS[i % GAPS.length];
      list.push(...own.slice(next, next + gap), ref);
      next += gap;
    });
    merged.set(item, [...list, ...own.slice(next)]);
  }
  return merged.get(item);
}

/** Sorunun `p`. kelimesi. Kelimeler bitince baştan alınır, tanıtımdakiler yine çıkmaz. */
export const exampleAt = (item, p) => {
  const list = questionExamples(item);
  return list[p % list.length];
};
/** Bu kuralda henüz hiç sorulmamış kelime sayısı. */
export const unseenWords = (item, record) =>
  Math.max(0, questionExamples(item).length - (record?.x ?? 0));

/** Araya karışan kelimenin kuralı önceki derstedir; açıklaması da oradan gösterilir. */
export const ruleOfWord = (item, ref) => (item.contrast?.includes(ref) ? item.needs[0] : item.id);

/** Adımın kelime adresi: okuma kelimesinin kendisi ya da kuralın o sıradaki örneği. */
export const refOf = (item, step) => (item.type === "kural" ? exampleAt(item, step.p) : item.ref);

const STARTS_SILENT = /^\u0627(?!\p{M})/u;
const PASS = "\u08d9";
const THREE_DOTS = "\u06db";
/** Karşılıklı üç noktanın öbür yeri en çok bu kadar kelime uzaksa aradaki bölüm birlikte gösterilir. */
const DOTS_REACH = 4;

/**
 * Kelimenin tek başına okunamadığı yerde komşusuyla birlikte gösterilen bölüm:
 *   - okunmayan elifle başlıyorsa önceki kelime, tenvinden geçiş varsa sonraki kelime;
 *   - üç nokta dersinde, yakınsa öbür üç noktaya kadar.
 * { from, to, text, start, end, clip }: kelime sıraları, ekrandaki metin, asıl kelimenin metindeki
 * yeri, sesin adresi ("s:a:k" ya da "s:a:k-m"); `stop`: sonunda durulabilir (ayet sonu ya da durak işareti),
 * o zaman son ses değişir. Metni pakette yoksa null.
 */
export function spanOf(item, ref, pack) {
  const { surah, verse, word } = parseRef(ref);
  const at = (w) => (w > 0 ? wordText(pack, `${surah}:${verse}:${w}`) : null);
  const own = at(word);
  if (!own) return null;
  let [from, to] = [word, word];
  if (STARTS_SILENT.test(own) && at(word - 1)) from--;
  if (own.includes(PASS) && at(word + 1)) to++;
  if (item.id === "kural-durak-uc-nokta" || item.part === "kelime-durak-uc-nokta") {
    for (let d = 1; d <= DOTS_REACH && from === to; d++) {
      if (at(word + d)?.includes(THREE_DOTS)) to = word + d;
      else if (at(word - d)?.includes(THREE_DOTS)) from = word - d;
    }
  }
  const words = Array.from({ length: to - from + 1 }, (_, i) => at(from + i));
  if (!words.every(Boolean)) return null;
  const start = words.slice(0, word - from).reduce((n, w) => n + w.length + 1, 0);
  return {
    from, to, text: words.join(" "), start, end: start + own.length,
    clip: from === to ? ref : `${surah}:${verse}:${from}-${to}`,
    stop: to === pack.verses[`${surah}:${verse}`].length || [...words.at(-1)].some((c) => PAUSES.includes(c)),
  };
}

/** Bölümün yazı boyu sırası (0 en büyük): telefonda tek satıra sığsın diye harf sayısına göre küçülür. */
export function spanSize({ from, to, text }, big = true) {
  const letters = text.replace(/\P{L}/gu, "").length;
  const step = from === to ? (letters > 10 ? 1 : 0) : letters > 20 ? 4 : letters > 14 ? 3 : letters > 9 ? 2 : 1;
  return step + (big ? 0 : 2);
}

/**
 * Renk yazının içinden geçirilirken kutunun dışında kalan işaret görünmez olurdu: yukarıdaki ve yana taşan durak işareti ile
 * satırın çok altındaki küçük nun için bırakılan boşluk (em).
 */
export function paintRoom(text) {
  const pause = [...text].filter((c) => PAUSES.includes(c)).length; // İki işaret üst üste durabilir.
  return { top: [0.3, 0.55][pause] ?? 1, bottom: text.includes(PASS) ? 0.95 : 0.35, side: pause ? 0.45 : 0.25 };
}

/** Tek kelimenin kendisi: ses kaydı ve hocaya gönderilenler bu kimlikle tutulur. */
export const wordItem = (ref) => ({ id: `kelime-${ref.replaceAll(":", "-")}`, type: "kelime", ref });

/**
 * Hocaya gönderilen kaydın ögesi ve yeniden sorulacak dersi: { item, asked } ya da null.
 * Kural örneğinin kendi kaydı yoktur; yeniden sorulan, kuralın kendisidir.
 */
export function sentItem(open, id) {
  const own = open.get(id);
  if (own) return { item: own, asked: id };
  const refs = (it) => [...(it.examples ?? []), ...(it.contrast ?? [])];
  const rule = open.items.find((it) => refs(it).some((ref) => wordItem(ref).id === id));
  const ref = rule && refs(rule).find((r) => wordItem(r).id === id);
  return rule ? { item: wordItem(ref), asked: rule.id } : null;
}

const textOf = (letters) => letters.map((l) => l.ch + l.marks).join("");

/** Elif lâm takısının lâmı: kelimenin başındaki (ya da ön ekten sonraki okunmayan) elifin ardındaki lâm; yoksa -1. */
function articleLam(letters) {
  const k = letters.findIndex((l) => l.ch === "ا" && (l.first ? l.bare || l.vowel === "\u064e" : l.silent === "vasil"));
  const lam = letters[k + 1];
  return k >= 0 && lam?.ch === "ل" && !lam.first && (lam.sukun || lam.silent === "lam") ? k + 1 : -1;
}
/** Allah lafzının şeddeli lâmı: önünde bir lâm daha vardır, ardında he gelir; yoksa -1. */
const lafzaLam = (letters) =>
  letters.findIndex((l, k) => l.ch === "ل" && l.shadda && letters[k - 1]?.ch === "ل" && !l.first);

const TENVIN = { "iki-ustun": "\u064b", "iki-esre": "\u064d", "iki-otre": "\u064c" };
/** Uzayan harfle birlikte onu uzatan harf de işaretlenir. */
const withCarrier = (test) => (l, k, all) => test(l) || all.some((x) => x.carrier === k && test(x));
const MARKED = {
  cezm: (l) => l.sukun,
  ra: (l) => l.ch === "ر",
  "yuvarlak-te": (l) => l.ch === "ة",
  hemze: (l) => l.hamza,
  "med-elif": withCarrier((l) => l.by === "elif"),
  "lam-elif": (l, k, all) =>
    (l.ch === "ل" && all[k + 1]?.ch === "ا") || (l.ch === "ا" && all[k - 1]?.ch === "ل"),
  "med-vav": withCarrier((l) => l.by === "vav"),
  "med-ya": withCarrier((l) => l.by === "ye" || l.by === "ceker"),
  sedde: (l) => l.shadda,
  asar: (l) => l.marks.includes("\u0670"),
  "vav-ya-elif": withCarrier((l) => l.by === "asar" && l.carrier !== undefined),
  "med-isareti": (l) => l.madda,
  "okunmayan-bas": (l) => l.silent === "vasil",
  "el-kameri": (l, k, all) => k === articleLam(all) || k === articleLam(all) - 1,
  "el-semsi": (l, k, all) => k === articleLam(all),
  lafzatullah: (l, k, all) => k === lafzaLam(all),
  zamir: (l, k, all) => k === all.length - 1,
  "okunmayan-son": (l) => l.silent === "son",
  "med-kasr": (l) => l.med || l.kasr,
  "tenvin-gecis": (l, k, all) => l.pass || Boolean(all[k + 1]?.pass && all[k + 1].bare && !all[k + 1].first),
  vakf: (l, k, all) => k === all.length - 1 || (k === all.length - 2 && stopSound(textOf(all)) === "ustun"),
  "durak-dur": (l) => l.pause,
  "durak-gec": (l) => l.pause,
  "durak-uc-nokta": (l) => l.marks.includes(THREE_DOTS),
  mukattaa: () => true,
  ...Object.fromEntries(Object.entries(TENVIN).map(([id, m]) => [id, (l) => l.vowel === m])),
};
const nameOf = (item) => item.id.replace(/^kural-/, "");

/**
 * Kuralın işaretinin kelimedeki yeri: [{ start, end }]; kelime çözülemiyorsa boş. Hecesi
 * hesaplanamayan kelimede de (ör. hurûf-ı mukattaa) 3. basamağın işaretleri yazıdan bulunur.
 */
export function markedParts(item, text) {
  const letters = analyze(text)?.letters ?? (item.stage === 3 ? readLetters(text) : null);
  const test = MARKED[nameOf(item)];
  if (!letters || !test) return [];
  const parts = [];
  for (const [k, { start, end }] of letters.entries()) {
    if (!test(letters[k], k, letters)) continue;
    if (parts.at(-1)?.end === start) parts.at(-1).end = end; // Harf ve onu uzatan harf tek bölümdür.
    else parts.push({ start, end });
  }
  return parts;
}

/** Bölümün içindeki asıl kelimenin işaretleri, bölümün metnindeki yerleriyle. */
export const markedInSpan = (item, span) =>
  markedParts(item, span.text.slice(span.start, span.end)).map((p) => ({ start: p.start + span.start, end: p.end + span.start }));

// Seçenek adları müfredattaki kural metinlerinin sözleridir.
const CHOICES = {
  ra: { kalin: "Kalın", ince: "İnce" },
  "el-semsi": { okunur: "Okunur", okunmaz: "Okunmaz" },
  lafzatullah: { kalin: "Kalın", ince: "İnce" },
  zamir: { uzar: "Uzatılır", uzamaz: "Uzatılmaz" },
  "med-kasr": { uzar: "Uzar", uzamaz: "Uzamaz" },
  vakf: { cezim: "Cezimli okunur", ustun: "Tek üstünlü okunur", he: "Cezimli he okunur", aynen: "Yazıldığı gibi okunur" },
  "durak-dur": { mutlaka: "Mutlaka durulur", dur: "Durmak daha iyi" },
  "durak-gec": { mutlaka: "Mutlaka durulur", dur: "Durmak daha iyi", gec: "Geçmek daha iyi", durulmaz: "Durulmaz" },
};
const PAUSE_KIND = Object.fromEntries([
  ["\u06d8", "mutlaka"], ...[..."\u0615\u06da\u08de\u08d6"].map((c) => [c, "dur"]),
  ...[..."\u0617\u08d5\u08d7"].map((c) => [c, "gec"]), ["\u06d9", "durulmaz"],
]);
const SHORT = "\u064e\u064f\u0650";
const KASRA = "\u0650";

/** Kelimenin harflerinden hesaplanan yanıt; hesap emin değilse null. `span`: komşusuyla birlikte bölüm. */
const VERDICT = {
  ra: (text) => raSound(analyze(text)),
  "el-semsi": (text) => {
    const letters = readLetters(text);
    const lam = letters ? articleLam(letters) : -1;
    return lam < 0 ? null : letters[lam].sukun ? "okunur" : "okunmaz";
  },
  lafzatullah: (text, span) => {
    const letters = readLetters(span.text);
    const lam = letters ? lafzaLam(letters) : -1;
    if (lam < 0 || letters[lam].start < span.start) return null;
    // Önceki sesli harfe, okunmayan elif ve lâm atlanarak gidilir.
    let k = lam - 1;
    while (k >= 0 && letters[k].bare && (letters[k].silent || letters[k].ch === "ل")) {
      if (letters[k].first && letters[k - 1]?.pause) return null; // Durulursa okunuş değişir.
      k--;
    }
    const before = letters[k];
    if (!before || !before.vowel || !(SHORT + "\u0670").includes(before.vowel)) return null;
    return before.vowel === KASRA ? "ince" : "kalin";
  },
  zamir: (text) => {
    const letters = analyze(text)?.letters;
    const last = letters?.at(-1);
    const before = letters?.at(-2);
    if (last?.ch !== "ه" || last.shadda || last.kasr || last.med || last.first || !before) return null;
    const short = Boolean(before.vowel) && SHORT.includes(before.vowel) && !before.long;
    if (short) return last.vowel === "\u064f" || last.vowel === "\u0656" ? "uzar" : null; // Uzayan esre çekerle yazılır.
    return (before.sukun || before.bare || before.long) && (last.vowel === "\u064f" || last.vowel === KASRA) ? "uzamaz" : null;
  },
  "med-kasr": (text) => {
    const marked = readLetters(text)?.filter((l) => l.med || l.kasr) ?? [];
    return marked.length === 1 ? (marked[0].med ? "uzar" : "uzamaz") : null;
  },
  vakf: (text) => stopSound(text),
  "durak-dur": pauseKind,
  "durak-gec": pauseKind,
};
function pauseKind(text) {
  const signs = [...text].filter((c) => PAUSES.includes(c) && c !== THREE_DOTS);
  return signs.length === 1 ? PAUSE_KIND[signs[0]] : null;
}

const JOIN = "\u200d";
/** Kendinden sonraki harfe bağlanmayanlar (Unicode ArabicShaping.txt). */
const NO_JOIN = "اءؤةدذرزو";

// Seçenek sorulan kurallar ve doğru yanıt olabilecek harf.
const ANSWER = {
  hemze: (l) => l.hamza,
  "med-elif": (l) => l.by === "elif",
  "med-vav": (l) => l.by === "vav",
  "med-ya": (l) => l.by === "ye" || l.by === "ceker",
  asar: (l) => l.marks.includes("\u0670"),
};

/**
 * Yanıtı işaretlerden hesaplanan soru: { options: [{ id, label } | { id, text }], answer }
 * ya da null. Null ise soru okuma ve kendini değerlendirmeyle sorulur.
 */
export function ruleQuestion(item, text, span = { text, start: 0, end: text?.length }) {
  const name = nameOf(item);
  if (CHOICES[name]) {
    const answer = text ? VERDICT[name](text, span) : null;
    const options = Object.entries(CHOICES[name]).map(([id, label]) => ({ id, label }));
    return answer && CHOICES[name][answer] ? { answer, options } : null;
  }
  const analysis = analyze(text);
  if (!analysis) return null;
  const isAnswer = ANSWER[name];
  if (!isAnswer) return null;
  const { letters } = analysis;
  const target = letters.findIndex(isAnswer);
  if (target < 0) return null;
  const sound = (l) => l.ch + l.marks;
  // Harf, kelimedeki biçimiyle gösterilir (ör. ortadaki yenin noktaları görünür).
  const joins = (l) => l && !NO_JOIN.includes(l.ch);
  const shape = (l) => {
    const k = letters.indexOf(l);
    const before = joins(letters[k - 1]) && l.ch !== "ء" ? JOIN : "";
    return before + sound(l) + (joins(l) && letters[k + 1] && letters[k + 1].ch !== "ء" ? JOIN : "");
  };
  const wrong = letters.filter((l, k) => {
    // Uzatma harfinin kendisi yanıt sanılabilir; sonda he uzatılan zamir olabilir.
    if (l.bare || isAnswer(l) || (l.ch === "ه" && k === letters.length - 1)) return false;
    if (name === "hemze") return true;
    // Uzayan ya da sesi tutulan hiçbir harf yanlış seçenek olarak gösterilmez.
    return !l.long && !l.shadda && !(l.sukun && "ویى".includes(l.ch));
  });
  const options = [letters[target], ...wrong]
    .filter((l, i, all) => all.findIndex((x) => sound(x) === sound(l)) === i)
    .sort((a, b) => a.start - b.start)
    .map((l) => ({ id: `harf-${l.start}`, text: shape(l) }));
  const answer = `harf-${letters[target].start}`;
  return options.length >= 2 ? { answer, options } : null;
}
