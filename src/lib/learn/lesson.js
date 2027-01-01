import { POSITIONS } from "./content.js";
import { unseenWords } from "./rules.js";
import { isDue } from "./schedule.js";
import { SETTINGS } from "./settings.js";
import { isLearned, isReady } from "./thresholds.js";

/**
 * Günlük dersi kurar. Adım: { b: bölüm, k: "tanit" | "soru" | "dinle",
 * i: öge kimliği, p: konum ya da örnek sırası } ya da { b, k: "dinle", v: "sure:ayet" }.
 */
const { seconds, shares } = SETTINGS;

export const stepSeconds = (step, type) => (step.k === "soru" ? seconds[type] : seconds[step.k]);

function questions(item, record) {
  if (item.type === "harf") return POSITIONS.map((_, p) => p);
  if (item.type === "kural") {
    return Array.from({ length: SETTINGS.ruleWordsPerReview }, (_, n) => (record?.x ?? 0) + n);
  }
  return [0];
}

/** Ögenin bir tekrarının süresi; ilk karşılaşmada tanıtma adımı eklenir. */
export const itemSeconds = (item, record) =>
  questions(item, record).length * seconds[item.type] +
  (record || item.type === "kelime" ? 0 : seconds.tanit);

/** Zamanı gelen tekrarlar, en çok bekleyen önce: sıra böylece her ögeye gelir. */
export function dueItems(open, state, day) {
  return open.items
    .filter((it) => open.usable(it.id) && state.items[it.id] && isDue(state.items[it.id].card, day))
    .sort((a, b) => state.items[a.id].card.due - state.items[b.id].card.due);
}

export const backlogSeconds = (open, state, day) =>
  dueItems(open, state, day).reduce((sum, it) => sum + itemSeconds(it, state.items[it.id]), 0);

/** Birikim iki dersin tekrara ayrılan süresini aştı mı? */
export function isHalted(open, state, day) {
  const share = shares[state.stage];
  const perLesson = share.isinma + share.okuma + share.anlama;
  return backlogSeconds(open, state, day) > SETTINGS.backlogLessons * perLesson;
}

/** Son ölçüm gelecekte görünüyorsa (saat yanlışken kaydedilmiş) beklenmez. */
export const isMeasureDay = (state, day) =>
  day - state.measured >= SETTINGS.measureEveryDays || state.measured > day + 1;

export const secondsLeft = (state, day) =>
  Math.max(0, SETTINGS.dayLimit - (state.log[day]?.load ?? 0));

/**
 * Geçerli basamak. Basamaktaki bütün ögeler hazır olunca ilerler, geri inmez.
 * Hız aranmaz: yavaş ama doğru okuyan bir basamakta kilitlenmemeli.
 * Metin paketi yokken kelimeli bir basamak atlanmaz.
 */
export function currentStage(open, state) {
  let stage = state.stage;
  const finished = (it) =>
    it.stage > stage ||
    (open.usable(it.id) ? isReady(state.items[it.id]) : open.hasText);
  while (stage < open.maxStage && open.items.every(finished)) stage++;
  return stage;
}

/** Sorular tur tur dizilir: aynı harfin üç konumu art arda gelmez. */
function toSteps(section, items, state) {
  const intro = [];
  const asked = [];
  for (const it of items) {
    const record = state.items[it.id];
    if (!record && it.type !== "kelime") intro.push({ b: section, k: "tanit", i: it.id });
    questions(it, record).forEach((p, round) => {
      (asked[round] ??= []).push({ b: section, k: "soru", i: it.id, p });
    });
  }
  return [...intro, ...asked.flat()];
}

/**
 * Dersi planlar: { kind, measure, cap, sec, steps } ya da yapılacak iş yoksa null.
 * kind: "gunluk" | "kisa" (yalnızca zamanı gelen tekrarlar).
 */
export function planLesson(open, state, day, kind) {
  const short = kind === "kisa";
  const share = shares[state.stage];
  const cap = Math.min(short ? SETTINGS.shortLesson : SETTINGS.dayLimit, secondsLeft(state, day));
  let left = short ? cap : cap - seconds.dinle;

  const planned = new Set();
  const sections = { isinma: [], yeni: [], olcum: [], okuma: [], anlama: [] };
  const spent = {};
  const take = (section, items, budget = Infinity, max = Infinity) => {
    let count = 0;
    for (const it of items) {
      if (count >= max || planned.has(it.id)) continue;
      const cost = itemSeconds(it, state.items[it.id]);
      if (cost > left || (spent[section] ?? 0) + cost > budget) continue;
      planned.add(it.id);
      sections[section].push(it);
      spent[section] = (spent[section] ?? 0) + cost;
      left -= cost;
      count++;
    }
  };

  const due = dueItems(open, state, day);
  if (short) {
    take("isinma", due);
  } else {
    const unseen = open.items.filter(
      (it) =>
        !state.items[it.id] &&
        open.usable(it.id) &&
        it.stage <= state.stage &&
        it.needs.every((id) => isReady(state.items[id])),
    );
    const rested = open.items
      .filter((it) => open.usable(it.id) && state.items[it.id] && state.items[it.id].t.d !== day)
      .sort((a, b) => state.items[a.id].t.d - state.items[b.id].t.d);
    const only = (type) => (it) => it.type === type;
    // Kelimeler okuma bölümünde zaten sorulur; ölçüm onları oradan almaz. Ölçülecek
    // öge yoksa (hepsinin tekrar zamanı gelmiş) ölçüm sonraki güne kalır.
    const measured = isMeasureDay(state, day)
      ? rested.filter(
          (it) =>
            !due.includes(it) &&
            it.type !== "kelime" &&
            // Kural yalnızca hiç görülmemiş kelimelerle ölçülür.
            (it.type !== "kural" || unseenWords(it, state.items[it.id]) >= SETTINGS.ruleWordsPerReview) &&
            // Araya giren soru, öğrenilmemiş anlamın 7 günlük arasını bozardı.
            (it.type !== "anlam" || isLearned(state.items[it.id])),
        )
      : [];
    // Günde bir kez yeni konu; ölçüm gününde ve birikim varken hiç.
    const allowNew = !measured.length && state.newDay !== day && !isHalted(open, state, day);

    // Kelimelerin tekrarı okuma, anlamların tekrarı anlama bölümündedir.
    take(
      "isinma",
      due.filter((it) => it.type !== "kelime" && !(it.type === "anlam" && share.anlama)),
      share.isinma,
    );
    if (allowNew) {
      const topics = unseen.filter((it) => it.type !== "kelime" && it.type !== "anlam");
      take("yeni", topics.filter((it) => it.part === topics[0].part), share.yeni);
    }
    take("olcum", measured, share.yeni);
    take("okuma", due.filter(only("kelime")), share.okuma);
    if (allowNew) {
      take("okuma", unseen.filter(only("kelime")), share.okuma, SETTINGS.newWordsPerDay);
    }
    take("anlama", due.filter(only("anlam")), share.anlama);
    if (allowNew) {
      take("anlama", unseen.filter(only("anlam")), share.anlama, SETTINGS.newMeaningsPerDay);
    }
    // Boş kalan süre önce kalan tekrarlara, sonra bilinen kelimelere gider.
    take("isinma", due);
    // İkinci derste bu alıştırma yoktur: yalnızca kalan tekrarlar gelir.
    if (state.newDay !== day) take("okuma", rested.filter(only("kelime")), share.okuma);
  }

  const steps = Object.entries(sections).flatMap(([name, items]) => toSteps(name, items, state));
  if (!steps.length) return null;
  // Gün gün başka ayet: aynı kelimeler her gün okunsa da hepsinin ayeti dinlenir.
  const word = short ? null : sections.okuma[day % sections.okuma.length];
  if (word) steps.push({ b: "dinleme", k: "dinle", v: word.ref.replace(/:\d+$/, "") });
  const sec = steps.reduce((sum, s) => sum + stepSeconds(s, open.get(s.i)?.type), 0);
  return { kind, measure: sections.olcum.length > 0, cap, sec, steps };
}

/** Aynı ders yeniden açılınca seçenekler aynı kalsın diye tohumlu sayı üreteci. */
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9;
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
}

/** Harf ve hece sorusunun seçenekleri (öge kimlikleri), en çok dört. */
export function optionsFor(open, state, lesson, at) {
  const step = lesson.steps[at];
  const item = open.get(step.i);
  const random = seeded(`${lesson.day}/${at}/${item.id}`);
  const score = (it) =>
    (item.mixes?.includes(it.id) || it.mixes?.includes(item.id) ? 4 : 0) +
    ([...it.text].some((c) => item.text.includes(c)) ? 2 : 0) +
    random();
  const same = open.items.filter((it) => it.type === item.type && it.text !== item.text);
  // Gösterilmiş ögelerden en çok üç çeldirici. İkiden azsa liste aynı parçadan, sonra
  // kalanlardan ikiye tamamlanır: iki seçenekli soruda şansla bilmek kolay olurdu.
  const introduced = new Set(
    lesson.steps.slice(0, at).filter((s) => s.k === "tanit").map((s) => s.i),
  );
  const isKnown = (it) => Boolean(state.items[it.id]) || introduced.has(it.id);
  const count = Math.min(3, Math.max(2, same.filter(isKnown).length));
  const tier = (it) => (isKnown(it) ? 20 : it.part === item.part ? 10 : 0);
  return same
    .map((it) => [tier(it) + score(it), it.id])
    .sort((a, b) => b[0] - a[0])
    .slice(0, count)
    .concat([[0, item.id]])
    .map(([, id]) => [random(), id])
    .sort((a, b) => a[0] - b[0])
    .map(([, id]) => id);
}
