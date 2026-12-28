import { createEmptyCard, fsrs } from "ts-fsrs";
import { SETTINGS } from "./settings.js";

/**
 * Tekrar zamanı: ts-fsrs (MIT), gün çözünürlüğünde.
 *
 * Gün, yerel takvim gününün 1970-01-01'den bu yana sırasıdır. Saat her zaman
 * dışarıdan verilir; bu dosya da motorun geri kalanı da saate bakmaz.
 */
const DAY = 86_400_000;
const at = (day) => new Date(day * DAY);

export const dayOf = (now) =>
  Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);

/** Gün sayısını gösterilecek tarihe çevirir. */
export const dateOf = (day) => {
  const d = at(day);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

/** Kullanıcının üç yanıtı, FSRS derecesiyle aynı sayıdır. */
export const FORGOT = 1;
export const HARD = 2;
export const REMEMBERED = 3;

const scheduler = fsrs({
  request_retention: SETTINGS.retention,
  maximum_interval: SETTINGS.maxInterval,
  enable_fuzz: false,
  enable_short_term: false, // Aynı gün içi tekrarı ders kurucu ekler.
});

/**
 * Kart: { s: kalıcılık, d: zorluk, last, due: gün, r: tekrar, l: unutma }.
 * `card` null ise ilk karşılaşma.
 */
export function review(card, rating, day, maxDays) {
  const before = card
    ? {
        ...createEmptyCard(at(day)),
        stability: card.s,
        difficulty: card.d,
        reps: card.r,
        lapses: card.l,
        state: 2,
        // Saat geri alınmışsa son tekrar gelecekte görünebilir.
        last_review: at(Math.min(card.last, day)),
      }
    : createEmptyCard(at(day));
  const { card: next } = scheduler.next(before, at(day), rating);
  const interval = Math.round((next.due - at(day)) / DAY);
  return {
    s: next.stability,
    d: next.difficulty,
    last: day,
    due: day + Math.max(1, Math.min(interval, maxDays)),
    r: next.reps,
    l: next.lapses,
  };
}

/** Son tekrarı gelecekte görünen kart (saat yanlışken kaydedilmiş) hemen sorulur. */
export const isDue = (card, day) => card.due <= day || card.last > day + 1;
