import {
  backlogSeconds, currentStage, planLesson, stepSeconds,
} from "./lesson.js";
import { FORGOT, HARD, REMEMBERED, dayOf } from "./schedule.js";
import { SETTINGS } from "./settings.js";
import { recordAnswer } from "./thresholds.js";

/**
 * Ders durumu ve özet günlük. Bütün işlevler saftır: durumu alır, yenisini
 * döner. Kayıt biçimi: docs/OGRENME-MOTORU.md
 */
export const createState = (day) => ({
  stage: 1,
  measured: day, // son ölçüm günü; ilk ölçüm bir hafta sonra
  newDay: null, // yeni konu verilen son gün
  items: {},
  lesson: null, // yarıda kalan ders
  last: null, // biten son dersin özeti
  log: {},
  weeks: {},
});

const HOUR = 3_600_000;

/** Yarıda kalan ders sürdürülebilir mi? Aynı gün ya da gece yarısından az sonra. */
export function canResume(state, now) {
  if (!state.lesson) return false;
  const idle = now.getTime() - state.lesson.touched;
  return state.lesson.day === dayOf(now) || (idle >= 0 && idle < SETTINGS.resumeHours * HOUR);
}

const emptyRow = { l: 0, half: 0, load: 0, sec: 0, rev: 0, rem: 0, neu: 0, q: 0, ok: 0, due: 0, x: {} };

/** Pazartesi başlayan haftanın sırası. */
export const weekOf = (day) => Math.floor((day + 3) / 7);

/** Eski günlerin ayrıntısını küçültür; günlük böylece sınırlı kalır. */
function compactLog(state, day) {
  const log = {};
  const weeks = { ...state.weeks };
  // Bugüne değil bir önceki derse göre: saat bir kez ileri kaymışsa ayrıntı silinmez.
  const latest = Math.max(...Object.keys(state.log).map(Number).filter((d) => d < day));
  for (const [key, row] of Object.entries(state.log)) {
    const d = Number(key);
    if (d < latest - SETTINGS.logDays) {
      const w = { days: 0, sec: 0, rev: 0, rem: 0, neu: 0, q: 0, ok: 0, ...weeks[weekOf(d)] };
      if (row.l) w.days++;
      for (const f of ["sec", "rev", "rem", "neu", "q", "ok"]) w[f] += row[f];
      weeks[weekOf(d)] = w;
    } else {
      // Geçmiş günlerde yalnızca hata yapılan ikililer durur.
      log[key] =
        d === day
          ? row
          : { ...row, x: Object.fromEntries(Object.entries(row.x).filter(([, [, wrong]]) => wrong)) };
    }
  }
  return { ...state, log, weeks };
}

const withRow = (state, day, change) => ({
  ...state,
  log: { ...state.log, [day]: change({ ...emptyRow, ...state.log[day] }) },
});

/** Süresi geçmiş yarım dersi kapatır. Verilmiş yanıtlar zaten kayıtlıdır. */
export function closeStale(state, now) {
  if (!state.lesson || canResume(state, now)) return state;
  const { day } = state.lesson;
  return { ...withRow(state, day, (row) => ({ ...row, half: row.half + 1 })), lesson: null };
}

/**
 * Gece yarısı civarında biten dersin hemen ardından yeni günün dersi verilmez:
 * dakikalar arayla iki ders, "iki ayrı gün" sayılırdı.
 */
export function isTooSoon(state, now) {
  if (!state.last || state.last.day === dayOf(now)) return false;
  const rest = now.getTime() - state.last.end;
  return rest >= 0 && rest < SETTINGS.resumeHours * HOUR;
}

/** Bugün için ders kurulabiliyorsa planı, yoksa null. Durumu değiştirmez. */
export function previewLesson(open, state, now, kind) {
  if (isTooSoon(state, now)) return null;
  return planLesson(open, { ...state, stage: currentStage(open, state) }, dayOf(now), kind);
}

/** Dersi başlatır. Sürdürülebilen ders varsa ya da iş yoksa durum aynen döner. */
export function startLesson(open, old, now, kind) {
  let state = closeStale(old, now);
  if (state.lesson) return state;
  if (isTooSoon(state, now)) return old;
  const day = dayOf(now);
  state = compactLog({ ...state, stage: currentStage(open, state) }, day);
  const plan = planLesson(open, state, day, kind);
  if (!plan) return old;
  // Birikim, günün ilk dersindeki hâliyle yazılır.
  if (!state.log[day]) {
    state = withRow(state, day, (row) => ({ ...row, due: backlogSeconds(open, state, day) }));
  }
  const full = kind === "gunluk";
  return {
    ...state,
    newDay: full ? day : state.newDay,
    lesson: { ...plan, day, at: 0, touched: now.getTime(), n: 0, ok: 0, neu: 0 },
  };
}

/** Harf ve hece sorusunun sonucu; kullanıcı kendisi derecelemez. */
export const ratingFor = (right, ms) =>
  !right ? FORGOT : ms > SETTINGS.hardSeconds * 1000 ? HARD : REMEMBERED;

/**
 * Geçerli adımı bitirir ve sonrakine geçer.
 * shownMs: adımın ekranda geçen süresi (ara verilen süre sayılmaz).
 * answer: tanıtma ve dinlemede null; soruda { rating, ms, options?, chosen? }.
 */
export function finishStep(open, state, now, answer = null, shownMs = 0) {
  const { lesson } = state;
  const { day } = lesson;
  const step = lesson.steps[lesson.at];
  const type = open.get(step.i)?.type;
  const cost = stepSeconds(step, type);
  const next = { ...lesson, at: lesson.at + 1, touched: now.getTime() };
  const items = { ...state.items };

  let out = withRow(state, day, (old) => {
    const row = { ...old, load: old.load + cost, sec: old.sec + Math.round(Math.min(120, shownMs / 1000)) };
    if (step.k !== "soru") return row;

    const before = state.items[step.i];
    const after = recordAnswer(before, { type, day, rating: answer.rating, ms: answer.ms, p: step.p });
    items[step.i] = after;
    const right = answer.rating !== FORGOT;
    row.q++;
    if (right) row.ok++;
    if (!before) row.neu++;
    // Hatırlama oranı yalnızca zamanı gelen tekrarlardan hesaplanır, öge başına bir kez.
    if (after.t.due) {
      if (after.t.n === 1) {
        row.rev++;
        if (right) row.rem++;
      } else if (!right && before.t.w !== FORGOT) row.rem--;
    }
    // Yeniden sorulan adımın doğrusu az önce gösterildi: ölçümü ve ikilileri iyi göstermesin.
    if (answer.options && !step.r) {
      row.x = { ...row.x };
      for (const other of answer.options) {
        if (other === step.i) continue;
        const pair = [step.i, other].sort().join("|");
        const [n, wrong] = row.x[pair] ?? [0, 0];
        row.x[pair] = [n + 1, wrong + (answer.chosen === other ? 1 : 0)];
      }
    }
    if (step.b === "olcum" && !step.r) {
      const [n, ok] = row.m ?? [0, 0];
      row.m = [n + 1, ok + (right ? 1 : 0)];
    }
    next.n++;
    if (right) next.ok++;
    if (!before) next.neu++;
    // Yanlış, süre kaldıysa dersin sonunda bir kez daha sorulur.
    if (!right && !step.r && lesson.sec + cost <= lesson.cap) {
      const end = lesson.steps.findIndex((s) => s.k === "dinle");
      next.steps = [...lesson.steps];
      next.steps.splice(end < 0 ? next.steps.length : end, 0, { ...step, r: 1 });
      next.sec = lesson.sec + cost;
    }
    return row;
  });

  out = { ...out, items, lesson: next };
  if (next.at < next.steps.length) return out;
  out = withRow(out, day, (row) => ({ ...row, l: row.l + 1 }));
  return {
    ...out,
    lesson: null,
    // Yarıda bırakılan ölçüm sayılmaz, sonraki derste yeniden gelir.
    measured: lesson.measure ? day : out.measured,
    last: { day, end: now.getTime(), kind: lesson.kind, n: next.n, ok: next.ok, neu: next.neu },
  };
}

/**
 * Kayıtlı dersi elimizdeki içeriğe uydurur: içerikten kalkan ya da metin
 * paketi olmadığı için gösterilemeyen adımlar atlanır.
 */
export function fitLesson(open, state) {
  const { lesson } = state;
  if (!lesson) return state;
  const fits = (s) => (s.k === "dinle" ? open.hasText : open.usable(s.i));
  if (lesson.steps.every(fits)) return state;
  const steps = lesson.steps.filter(fits);
  const at = lesson.steps.slice(0, lesson.at).filter(fits).length;
  if (at < steps.length) return { ...state, lesson: { ...lesson, steps, at } };
  // Geriye gösterilebilen adım kalmadı. Sorulmayan ögeler sonraki derslerde gelir.
  return { ...withRow(state, lesson.day, (row) => ({ ...row, half: row.half + 1 })), lesson: null };
}

/** Bir sonraki tekrarın günü; hiç öge yoksa null. */
export function nextDueDay(open, state) {
  const days = open.items
    .filter((it) => open.usable(it.id) && state.items[it.id])
    .map((it) => state.items[it.id].card.due);
  return days.length ? Math.min(...days) : null;
}

/**
 * Hocanın "tekrar çalış" dediği ögeyi öne alır: bugün ya da sıradaki derste
 * yeniden sorulur. Yalnızca tekrar günü değişir. Hiç sorulmamış ögede
 * yapacak iş yoktur, zaten sırası gelince sorulacaktır.
 */
export function askAgain(state, id, now) {
  const record = state.items[id];
  const day = dayOf(now);
  if (!record || record.card.due <= day) return state;
  return { ...state, items: { ...state.items, [id]: { ...record, card: { ...record.card, due: day } } } };
}
