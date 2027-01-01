import { createState } from "./progress.js";

/**
 * Öğrenme kayıtları. İlerleme tek anahtardadır: ders adımı ile öge kaydı
 * birlikte yazılır, biri ötekinden geride kalamaz. Biçim: docs/OGRENME-MOTORU.md
 */
const KEY = "quran-app:learn";
const REPORTS_KEY = "quran-app:learn-reports";
const VERSION = 1;
const MAX_REPORTS = 200;
export const MAX_NOTE = 300;

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = Number.isInteger;
const isCount = (v) => isInt(v) && v >= 0;
const isDayOrNull = (v) => v === null || isInt(v);

const isCard = (c) =>
  isObject(c) && Number.isFinite(c.s) && c.s > 0 && Number.isFinite(c.d) && c.d >= 1 && c.d <= 10 &&
  isInt(c.last) && isInt(c.due) && isCount(c.r) && isCount(c.l);

const isRecord = (r) =>
  isObject(r) && isCard(r.card) && isCount(r.ok) && isCount(r.good) && isDayOrNull(r.learned) &&
  typeof r.ready === "boolean" && isObject(r.t) && isInt(r.t.d) && isDayOrNull(r.t.g) && isCount(r.t.n) && r.t.n > 0 &&
  isCount(r.t.k) && Number.isFinite(r.t.ms) && [1, 2, 3].includes(r.t.w) && Array.isArray(r.t.p) &&
  (r.t.b === null || isCard(r.t.b)) &&
  ((r.x === undefined && r.w === undefined) || (isCount(r.x) && Array.isArray(r.w)));

const isStep = (s) =>
  isObject(s) && typeof s.b === "string" &&
  (s.k === "dinle"
    ? /^\d+:\d+$/.test(s.v)
    : typeof s.i === "string" && (s.k === "tanit" || (s.k === "soru" && isCount(s.p))));

const isLesson = (l) =>
  isObject(l) && ["gunluk", "kisa"].includes(l.kind) && isInt(l.day) && isCount(l.at) &&
  Array.isArray(l.steps) && l.steps.every(isStep) && l.at < l.steps.length &&
  [l.touched, l.cap, l.sec].every(Number.isFinite) && [l.n, l.ok, l.neu].every(isCount);

const isLast = (l) =>
  isObject(l) && isInt(l.day) && Number.isFinite(l.end) && [l.n, l.ok, l.neu].every(isCount);

const isRow = (r) =>
  isObject(r) && ["l", "half", "load", "sec", "rev", "rem", "neu", "q", "ok", "due"].every((f) => isCount(r[f])) &&
  isObject(r.x) && Object.values(r.x).every((p) => Array.isArray(p) && p.length === 2 && p.every(isCount)) &&
  (r.m === undefined || (Array.isArray(r.m) && r.m.every(isCount)));

const isWeek = (w) =>
  isObject(w) && ["days", "sec", "rev", "rem", "neu", "q", "ok"].every((f) => isCount(w[f]));

/** Okunabilen her parçayı alır; `whole` hiçbir şey atılmadıysa doğrudur. */
function salvage(data, day) {
  const state = createState(day);
  let whole = true;
  const pick = (field, ok) => {
    if (ok(data[field])) state[field] = data[field];
    else whole = false;
  };
  const pickEach = (field, ok) => {
    if (!isObject(data[field])) {
      whole = false;
      return;
    }
    for (const [key, value] of Object.entries(data[field])) {
      if (ok(value)) state[field][key] = value;
      else whole = false;
    }
  };
  pick("stage", (v) => [1, 2, 3, 4].includes(v));
  pick("measured", isInt);
  pick("newDay", isDayOrNull);
  pick("lesson", (v) => v === null || isLesson(v));
  pick("last", (v) => v === null || isLast(v));
  pickEach("items", isRecord);
  pickEach("log", isRow);
  pickEach("weeks", isWeek);
  return { state, whole };
}

const readRaw = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

/** Bozuk kaydın aslını ayrı anahtarda saklar; saklanamazsa false. */
export function keepCopy(key, raw, now) {
  try {
    localStorage.setItem(`${key}-bozuk-${now.getTime()}`, raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * İlerlemeyi okur: { status, state, raw }.
 *   ok       — kayıt sağlam ya da hiç yok (state boş başlar)
 *   repaired — bir kısmı okunamadı; aslı ayrı anahtarda duruyor, sağlam kısımla sürülür
 *   newer    — daha yeni sürümün kaydı; dokunulmaz, state null
 *   blocked  — bozuk ve kopyası alınamadı ya da depolama kapalı; dokunulmaz, state null
 */
export function loadState(now, day) {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { status: "blocked", state: null, raw: null };
  }
  if (raw === null) return { status: "ok", state: createState(day), raw };
  const data = parse(raw);
  if (isObject(data) && isInt(data.v) && data.v > VERSION) {
    return { status: "newer", state: null, raw };
  }
  const readable = isObject(data) && data.v === VERSION;
  const { state, whole } = readable ? salvage(data, day) : { state: createState(day), whole: false };
  if (whole) return { status: "ok", state, raw };
  if (!keepCopy(KEY, raw, now)) return { status: "blocked", state: null, raw };
  // Onarılan hâl hemen yazılır; yoksa her açılışta yeni bir kopya oluşurdu.
  const saved = saveState(state, raw);
  if (saved.error) return { status: "blocked", state: null, raw };
  return { status: "repaired", state, raw: saved.raw };
}

/**
 * İlerlemeyi yazar. `raw`, son okunan ya da yazılan hâldir: kayıt o zamandan
 * beri başka bir sekmede değiştiyse üstüne yazılmaz ("changed").
 */
export function saveState(state, raw) {
  const next = JSON.stringify({ v: VERSION, ...state });
  try {
    if (localStorage.getItem(KEY) !== raw) return { error: "changed" };
    localStorage.setItem(KEY, next);
  } catch {
    return { error: "full" };
  }
  return { raw: next };
}

/** Hata bildirimleri: [{ at, item, step, note, content }] */
export function getReports() {
  try {
    const data = parse(localStorage.getItem(REPORTS_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Bildirimi kaydeder; kaydedilemezse false. */
export function addReport({ item, step, note, content }, now) {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (raw !== null && !Array.isArray(parse(raw)) && !keepCopy(REPORTS_KEY, raw, now)) return false;
    const list = getReports();
    if (list.length >= MAX_REPORTS) return false;
    list.push({ at: now.toISOString(), item, step, note: note.trim().slice(0, MAX_NOTE), content });
    localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Hocaya gönderilip yanıtı beklenen kayıtlar: [{ id, day }]. Ses burada durmaz. */
const SENT_KEY = "quran-app:learn-sent";
export function getSent() {
  const data = parse(readRaw(SENT_KEY));
  return Array.isArray(data) ? data.filter((x) => isObject(x) && typeof x.id === "string" && isInt(x.day)) : [];
}

const writeSent = (list) => {
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};
export const addSent = (id, day) => writeSent([...getSent().filter((x) => x.id !== id), { id, day }]);
export const removeSent = (id) => writeSent(getSent().filter((x) => x.id !== id));
