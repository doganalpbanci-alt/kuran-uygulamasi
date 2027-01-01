import { SETTINGS } from "./settings.js";
import { analyze, raSound } from "./syllables.js";

/**
 * 2. basamağın kural dersleri: hangi kelime nerede gösterilir, kuralın işareti
 * kelimenin neresinde, sorunun yanıtı hesaplanabiliyor mu? Kural metni burada
 * yazılmaz; müfredattan gelir.
 */

/** Tanıtımda gösterilen örnekler; bunlar hiçbir soruda çıkmaz. */
export const introExamples = (item) => item.examples.slice(0, SETTINGS.ruleIntroWords);
const questionExamples = (item) => item.examples.slice(SETTINGS.ruleIntroWords);

/** Sorunun `p`. kelimesi. Kelimeler bitince baştan alınır, tanıtımdakiler yine çıkmaz. */
export const exampleAt = (item, p) => {
  const list = questionExamples(item);
  return list[p % list.length];
};
/** Bu kuralda henüz hiç sorulmamış kelime sayısı. */
export const unseenWords = (item, record) =>
  Math.max(0, questionExamples(item).length - (record?.x ?? 0));

/** Adımın kelime adresi: okuma kelimesinin kendisi ya da kuralın o sıradaki örneği. */
export const refOf = (item, step) => (item.type === "kural" ? exampleAt(item, step.p) : item.ref);

/** Tek kelimenin kendisi: ses kaydı ve hocaya gönderilenler bu kimlikle tutulur. */
export const wordItem = (ref) => ({ id: `kelime-${ref.replaceAll(":", "-")}`, type: "kelime", ref });

/**
 * Hocaya gönderilen kaydın ögesi ve yeniden sorulacak dersi: { item, asked } ya da null.
 * Kural örneğinin kendi kaydı yoktur; yeniden sorulan, kuralın kendisidir.
 */
export function sentItem(open, id) {
  const own = open.get(id);
  if (own) return { item: own, asked: id };
  const rule = open.items.find((it) => it.examples?.some((ref) => wordItem(ref).id === id));
  const ref = rule?.examples.find((r) => wordItem(r).id === id);
  return rule ? { item: wordItem(ref), asked: rule.id } : null;
}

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
  ...Object.fromEntries(Object.entries(TENVIN).map(([id, m]) => [id, (l) => l.vowel === m])),
};
const nameOf = (item) => item.id.replace(/^kural-/, "");

/** Kuralın işaretinin kelimedeki yeri: [{ start, end }]; kelime çözülemiyorsa boş. */
export function markedParts(item, text) {
  const letters = analyze(text)?.letters;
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

const JOIN = "\u200d";
/** Kendinden sonraki harfe bağlanmayanlar (Unicode ArabicShaping.txt). */
const NO_JOIN = "اءؤةدذرزوى";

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
export function ruleQuestion(item, text) {
  const name = nameOf(item);
  const analysis = analyze(text);
  if (!analysis) return null;
  if (name === "ra") {
    const answer = raSound(analysis);
    return answer && { answer, options: [{ id: "kalin", label: "Kalın" }, { id: "ince", label: "İnce" }] };
  }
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
