import { SETTINGS } from "./settings.js";

/**
 * Müfredatın (src/data/mufredat.json) derse açık bölümü ve ders ekranında
 * gösterilen açıklamaları. Açıklamaların tamamı müfredattan gelir; burada
 * yeni bilgi yazılmaz.
 */
export function openCurriculum(data) {
  const stages = (list) => list.filter((x) => x.stage <= SETTINGS.openStage);
  return { ...data, lessons: stages(data.lessons), items: stages(data.items) };
}

const letterId = (item) => (item.type === "harf" ? item.id : item.id.replace(/^hece-(\w+)-\w+$/, "harf-$1"));

/** Ögenin dersi: { id, title, body, source }. */
export const lessonOf = (content, item) => content.lessons.find((l) => l.parts.includes(item.part));

/** Sırası gelen ders: içinde hâlâ "hazır" olmayan öge bulunan ilk ders; hepsi bittiyse null. */
export const currentLesson = (open, content, isDone) =>
  content.lessons.find((l) =>
    open.items.some((it) => l.parts.includes(it.part) && open.usable(it.id) && !isDone(it.id)),
  ) ?? null;

const HAREKE = { "\u064e": "Üstün", "\u0650": "Esre", "\u064f": "Ötre" };

/** "Üstün: … Esre: … Ötre: …" biçimindeki ilk ders açıklamasından harekelerin her biri. */
function harekeNotes(content) {
  const body = content.lessons[0].body;
  return Object.fromEntries(
    body
      .split(/(?=(?:Üstün|Esre|Ötre): )/)
      .slice(1)
      .map((part) => {
        const [name] = part.split(":", 1);
        return [name, part.slice(name.length + 1).trim()];
      }),
  );
}

/** Aynı kitabın sayfaları birleştirilir: "MEB, … s. 34, 35". */
export function sourceText(content, keys) {
  const pages = new Map();
  for (const key of new Set(keys)) {
    const { title, where } = content.sources[key];
    const page = /^s\. (\d+)$/.exec(where)?.[1];
    if (page) pages.set(title, [...(pages.get(title) ?? []), Number(page)]);
  }
  return [...pages]
    .map(([title, list]) => `${title}, s. ${list.sort((a, b) => a - b).join(", ")}`)
    .join("; ");
}

/**
 * Tanıtma ekranının bilgisi.
 * harf: { mahrec, ozellik, source }; hece: { name, body, extra, ozellik, source }
 */
export function introOf(content, item) {
  const letter = content.letters.find((l) => l.id === letterId(item));
  if (item.type === "harf") {
    return {
      mahrec: letter.mahrec,
      ozellik: letter.ozellik,
      source: sourceText(content, [...letter.source, ...item.source]),
    };
  }
  const name = HAREKE[item.text.slice(1)];
  const lesson = lessonOf(content, item);
  // Ra'nın okunuşu harekeye göre değişir; kuralı kendi grubunun açıklamasındadır.
  const extra = letter.id === "harf-0631" ? (/Ra .*$/.exec(lesson.body)?.[0] ?? null) : null;
  return {
    name,
    body: harekeNotes(content)[name],
    extra,
    ozellik: letter.ozellik,
    source: sourceText(content, [...item.source, ...(extra ? lesson.source : letter.source)]),
  };
}

/** Kural dersinin metni: { title, body, ask, source, hoca }. Hepsi müfredattandır. */
export function ruleInfo(content, item) {
  const lesson = lessonOf(content, item);
  return {
    title: item.title,
    body: item.body,
    ask: lesson.ask,
    source: sourceText(content, item.source),
    hoca: Boolean(lesson.hoca),
  };
}

/** Tenvinden geçişte çift harekenin tek okunduğu; müfredattan alınır. */
export function passNote(content) {
  const rule = content.items.find((it) => it.id === "kural-tenvin-gecis");
  return { text: rule.body.split(/(?<=\.) /)[0], source: sourceText(content, rule.source) };
}

/** Şeddeli harfin neden iki heceye girdiği; kaynağıyla birlikte müfredattan alınır. */
export function sharedLetterNote(content) {
  const rule = content.items.find((it) => it.id === "kural-sedde");
  return { text: rule.body.split(/(?<=\.) /)[0], source: sourceText(content, rule.source) };
}
