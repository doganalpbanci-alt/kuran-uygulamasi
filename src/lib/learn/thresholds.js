import { POSITIONS } from "./content.js";
import { FORGOT, isDue, review } from "./schedule.js";
import { SETTINGS } from "./settings.js";

/**
 * Tek ögenin kaydı ve "öğrendim" eşikleri.
 *
 * Kayıt: {
 *   card     — tekrar kartı (schedule.js),
 *   ok, good — önceki günlerden, doğruluğu / doğruluğu ve hızı tutan gün sayısı,
 *   learned  — "öğrendim" eşiğinin aşıldığı gün ya da null (geri alınmaz),
 *   t        — son çalışılan gün: { d: gün, n: soru, k: doğru, ms: doğruların süresi,
 *              w: en kötü yanıt, p: sorulan konumlar, b: günün başındaki kart,
 *              g: ondan önce çalışılan gün ya da null, due: zamanı gelmiş miydi }
 *   x, w     — yalnızca kural: görülen örnek sayısı ve son örneklerin sonucu (1/0)
 * }
 * Günün bütün yanıtları tek tekrar sayılır: kart her yanıtta, günün başındaki
 * hâlinden en kötü yanıtla yeniden hesaplanır. Ders nerede kesilirse kesilsin
 * kayıt böylece tutarlı kalır. Zamanı gelmeden doğru yanıtlanan ögenin (ölçüm,
 * kelime alıştırması) tekrar günü değişmez; yoksa hatırlama oranı ölçülemezdi.
 */
const { learned: LIMIT } = SETTINGS;

const accurate = (t, type) =>
  t.k / t.n >= LIMIT.accuracy && (type !== "harf" || t.p.length === POSITIONS.length);
const quick = (t) => t.ms / t.k <= LIMIT.letterSeconds * 1000;

function meets(record, type, day) {
  const { t } = record;
  switch (type) {
    case "harf":
    case "hece":
      return record.good + (accurate(t, type) && quick(t) ? 1 : 0) >= LIMIT.days;
    case "kelime":
      return record.ok + (accurate(t, type) ? 1 : 0) >= LIMIT.days;
    case "kural":
      return (
        record.w.length === LIMIT.ruleWords &&
        record.w.reduce((a, b) => a + b, 0) >= LIMIT.ruleRight
      );
    case "anlam":
      return t.w !== FORGOT && t.g !== null && day - t.g >= LIMIT.meaningGapDays;
  }
}

/** Kaydın türü: kural yalnızca öğrenilince, ötekiler iki doğru günden sonra hazırdır. */
const readyNow = (record, type) =>
  record.learned !== null ||
  (type !== "kural" && record.ok + (accurate(record.t, type) ? 1 : 0) >= LIMIT.days);

/** Bu öge ön koşul olarak yeterli mi? Hız burada aranmaz: yavaş ama doğru okuyan ilerler. */
export const isReady = (record) => Boolean(record?.ready);
export const isLearned = (record) => record != null && record.learned !== null;

/** Yanıtı kayda işler; yeni kayıt döner. */
export function recordAnswer(old, { type, day, rating, ms, p }) {
  const record = old
    ? { ...old }
    : { card: null, ok: 0, good: 0, learned: null, ...(type === "kural" ? { x: 0, w: [] } : {}) };

  if (record.t?.d !== day) {
    if (record.t && accurate(record.t, type)) {
      record.ok++;
      if (quick(record.t)) record.good++;
    }
    const previous = record.t?.d ?? null;
    // Son çalışma gelecekte görünüyorsa saat yanlıştı: o günün şişirdiği aralık atılır.
    const base = previous !== null && previous > day + 1 ? record.t.b : record.card;
    record.t = {
      d: day, g: previous, n: 0, k: 0, ms: 0, w: 3, p: [],
      b: base,
      due: record.card !== null && isDue(record.card, day),
    };
  }
  const right = rating !== FORGOT;
  const t = record.t;
  record.t = {
    ...t,
    n: t.n + 1,
    k: t.k + (right ? 1 : 0),
    ms: t.ms + (right ? Math.round(ms) : 0),
    w: Math.min(t.w, rating),
    p: type === "harf" && !t.p.includes(p) ? [...t.p, p] : t.p,
  };
  // Yalnızca ilk kez görülen örnek ölçüme girer; yanlışın aynı dersteki tekrarı girmez.
  if (type === "kural" && p >= record.x) {
    record.x = p + 1;
    record.w = [...record.w, right ? 1 : 0].slice(-LIMIT.ruleWords);
  }

  if (record.learned === null && meets(record, type, day)) record.learned = day;
  record.ready = readyNow(record, type);
  // Unutulan öge, ne kadar iyi bilinirse bilinsin ertesi gün gelir.
  const maxDays =
    record.t.w === FORGOT || !record.ready
      ? SETTINGS.startingInterval
      : isLearned(record)
        ? SETTINGS.maxInterval
        : SETTINGS.unlearnedInterval;
  const early = record.t.b !== null && !record.t.due && record.t.w !== FORGOT;
  record.card = early ? record.t.b : review(record.t.b, record.t.w, day, maxDays);
  return record;
}

/**
 * Sure eşiği: yüzünden akıcı okuma (kullanıcının ya da hocanın beyanı) ve
 * kelimelerinin en az %90'ının anlamı.
 */
export function isSurahLearned(open, state, surah, readsFluently) {
  const meanings = open.items.filter((it) => it.type === "anlam" && it.ref.startsWith(`${surah}:`));
  const known = meanings.filter((it) => isLearned(state.items[it.id])).length;
  return readsFluently && meanings.length > 0 && known / meanings.length >= LIMIT.surahMeanings;
}
