import { digest, makeDb } from "../idb.js";
import { keepCopy } from "./store.js";
import { cutRange, ROW_COUNT, cutWav, findSounds, findStarts, joinParts, readRows, rowItems, toWav, wavSamples } from "./teacher.js";

/**
 * Hocanın ve kullanıcının ses kayıtları. Sesler yalnızca bu cihazdadır
 * (IndexedDB); bu dosyada ağ isteği yoktur. Kesim sınırları ve onaylar
 * localStorage'dadır ve yedeğe girer. Biçim: docs/OGRENME-MOTORU.md
 */
const KEY = "quran-app:learn-sounds";
const VERSION = 1;
const MAX_FILE_SIZE = 200 * 1024 * 1024;
const MAX_MINUTES = 40;
export const RATE = 24000;

const db = makeDb("quran-app-sounds", { files: "id", clips: "id", takes: "id" });

/** Kullanıcıya olduğu gibi gösterilebilen hata. */
export class SoundError extends Error {}

const CHANGED = "Bu satırın kesimi ya da gönderim bu arada değişti (başka bir sekmede olabilir). Ekranı kapatıp yeniden aç.";
const NEWER = "Ses kaydı uygulamanın daha yeni bir sürümüne ait. Önce uygulamayı güncelle.";

const empty = () => ({ v: VERSION, main: null, own: {}, files: {}, rows: {}, refused: {}, sent: null, sends: 0 });

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isSpan = (v) => Array.isArray(v) && v.length >= 2 && v.every(Number.isFinite) && v[0] < v[1];
const isSpans = (v) => Array.isArray(v) && v.every(isSpan);
const isFile = (f) =>
  isObject(f) && Number.isFinite(f.ms) && isSpans(f.sounds) && isSpans(f.dropped) && isObject(f.starts) &&
  Object.values(f.starts).every((k) => Number.isInteger(k) && k >= 0 && k < f.sounds.length) &&
  Array.isArray(f.checked) && (f.only === null || Number.isInteger(f.only));
const isRow = (r) => isObject(r) && typeof r.file === "string" && isSpans(r.cut) && r.cut.length === 4 && isSpan(r.number);
const isSent = (s) =>
  isObject(s) && Number.isInteger(s.no) && Number.isInteger(s.day) && Array.isArray(s.wrong) && isObject(s.rows) &&
  Object.values(s.rows).every((r) => isObject(r) && typeof r.file === "string" && isSpans(r.cut));
const isRecord = (d) =>
  isObject(d) && (d.main === null || typeof d.main === "string") && isObject(d.own) &&
  isObject(d.files) && Object.values(d.files).every(isFile) &&
  isObject(d.rows) && Object.entries(d.rows).every(([n, r]) => n >= 1 && n <= ROW_COUNT && isRow(r)) &&
  isObject(d.refused) && Object.values(d.refused).every((list) => Array.isArray(list) && list.every((x) => isObject(x) && typeof x.file === "string" && isSpans(x.cut))) &&
  Number.isInteger(d.sends) && (d.sent === null || isSent(d.sent));

/**
 * Kayıt: { status: "ok" | "newer" | "damaged", data }. "newer" daha yeni
 * sürümün, "damaged" okunamayan kaydıdır; ikisinde de hiçbir hoca sesi çalınmaz.
 */
export function loadSounds() {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { status: "damaged", data: empty() };
  }
  if (raw === null) return { status: "ok", data: empty() };
  try {
    const data = JSON.parse(raw);
    if (Number.isInteger(data?.v) && data.v > VERSION) return { status: "newer", data: empty() };
    if (data?.v === VERSION && isRecord(data)) return { status: "ok", data };
  } catch {
    // Aşağıda bozuk sayılır.
  }
  return { status: "damaged", data: empty() };
}

/** Kaydı okuyup değiştirir ve yazar; yazılamazsa hata verir. */
function change(edit, now = new Date()) {
  const { status, data } = loadSounds();
  if (status === "newer") throw new SoundError(NEWER);
  if (status === "damaged") {
    const raw = localStorage.getItem(KEY);
    if (raw !== null && !keepCopy(KEY, raw, now)) throw new SoundError("Ses kaydı okunamadı ve kopyası alınamadı. Depolamada yer aç.");
  }
  const next = edit(data);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new SoundError("Kaydedilemedi: depolama dolu ya da kapalı.");
  }
  return next;
}

/** Sesi 24 kHz tek kanala çözer. */
export async function decode(bytes) {
  const context = new OfflineAudioContext(1, 1, RATE);
  const audio = await context.decodeAudioData(bytes.slice(0)); // Çözücü veriyi tüketir.
  const out = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const channel = audio.getChannelData(c);
    for (let i = 0; i < out.length; i++) out[i] += channel[i] / audio.numberOfChannels;
  }
  return out;
}

const lengthOf = (samples) => Math.round((samples.length / RATE) * 1000);

// Açık dosyanın çözülmüş hâli; büyük olduğu için yalnızca sonuncusu tutulur.
let opened = { id: null, samples: null };

/** Dosyanın sesi; bu cihazda yoksa null. */
export async function openFile(id) {
  if (opened.id === id) return opened.samples;
  const stored = await db.get("files", id).catch(() => null);
  if (!stored) return null;
  const samples = await decode(stored.bytes);
  opened = { id, samples };
  return samples;
}
export const closeFile = () => {
  opened = { id: null, samples: null };
};

const sameCut = (a, b) => a[0] === b[0] && a[1] === b[1];

const clipsOf = (samples, row, { file, cut }) =>
  rowItems(row).map((id, i) => ({ id, file, cut: cut[i], wav: cutWav(samples, RATE, cut[i]) }));

/** Kullanılmayan dosya kayıtlarını ve seslerini atar. */
async function prune() {
  const gone = [];
  change((data) => {
    const used = new Set([data.main, ...Object.values(data.own), ...Object.values(data.rows).map((r) => r.file)]);
    const files = Object.fromEntries(Object.entries(data.files).filter(([id]) => used.has(id) || !gone.push(id)));
    return { ...data, files };
  });
  if (gone.length) await db.remove("files", ...gone);
}

/** Onaylı satırların seslerini, geri yüklenen aynı dosyadan yeniden keser. */
async function restore(id, samples, data) {
  const known = data.files[id];
  if (Math.abs(known.ms - lengthOf(samples)) > 100) return 0;
  const sounds = findSounds(samples, RATE);
  const heard = ([from, to]) => sounds.some(([s, e]) => Math.min(e, to) - Math.max(s, from) >= 50);
  const rows = Object.entries(data.rows).filter(([, r]) => r.file === id && r.cut.every(heard));
  if (rows.length) await db.put("clips", ...rows.flatMap(([n, r]) => clipsOf(samples, Number(n), r)));
  return rows.length;
}

// Bu kadar az ses, bütün listenin değil tek satırın kaydıdır.
const ONE_ROW = 10;

/**
 * Hoca kaydını açar, böler ve saklar. `row` verilirse dosya yalnızca o
 * satırındır. Daha önce yüklenmiş dosya tanınır: sınırlar ve onaylar geri gelir.
 * Kimlik dosyanın özetidir; tek satırlık dosyada sonuna satır eklenir, yoksa
 * aynı dosyanın iki ayrı kullanımı birbirinin kaydını bozardı.
 * Sonuç: { id, restored: geri gelen onaylı satır sayısı, known }
 */
export async function importFile(file, row = null) {
  if (file.size > MAX_FILE_SIZE) throw new SoundError("Dosya çok büyük (en çok 200 MB).");
  if (loadSounds().status === "newer") throw new SoundError(NEWER);
  let bytes;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new SoundError("Dosya açılamadı. Yeniden seçmeyi dene.");
  }
  const hash = await digest(bytes);
  let samples;
  try {
    samples = await decode(bytes);
  } catch {
    throw new SoundError("Bu dosya ses olarak açılamadı. Kaydı m4a, mp3 ya da wav olarak iste.");
  }
  if (lengthOf(samples) > MAX_MINUTES * 60_000) throw new SoundError("Kayıt çok uzun (en çok 40 dakika).");

  const before = loadSounds().data;
  const sounds = findSounds(samples, RATE);
  // Yedekten dönen kullanıcı, tek satırlık dosyayı ana düğmeden de seçebilir.
  const own = Object.keys(before.files).find((x) => x.startsWith(`${hash}.`));
  const id =
    row !== null ? `${hash}.${row}` : !before.files[hash] && own && sounds.length <= ONE_ROW ? own : hash;
  const known = before.files[id] !== undefined;
  if (!known && !sounds.length) {
    throw new SoundError("Kayıtta ses ile sessizlik ayırt edilemedi: boş ya da çok gürültülü olabilir.");
  }
  try {
    await db.put("files", { id, bytes });
  } catch {
    throw new SoundError("Kayıt saklanamadı (depolama dolu ya da kapalı olabilir).");
  }
  const only = known ? before.files[id].only : row;
  const data = change((d) => ({
    ...d,
    main: only === null ? id : d.main,
    own: only === null ? d.own : { ...d.own, [only]: id },
    files: known
      ? d.files
      : {
          ...d.files,
          [id]: {
            ms: lengthOf(samples), only, sounds, dropped: [], checked: [],
            starts: only === null ? findStarts(sounds) : {},
          },
        },
  }));
  opened = { id, samples };
  const restored = known ? await restore(id, samples, data) : 0;
  await prune();
  return { id, known, restored };
}

/** Satırın kullanılacağı dosya: kendi dosyası varsa o, yoksa asıl kayıt. */
export const fileOfRow = (data, row) => data.own[row] ?? data.main;

/**
 * Satırın dosyadaki yeri ve durumu (teacher.js readRows); dosya yoksa null.
 * Hocanın bu dosyada yanlış bulduğu satır (`refused`), hoca düzeltilmişini
 * onaylayana ya da yeni dosya gelene kadar eksik sayılır.
 */
export function rowView(data, row) {
  const id = fileOfRow(data, row);
  const file = id && data.files[id];
  if (!file) return null;
  const view = readRows(file)[row];
  const approval = data.rows[row];
  const refused =
    Boolean(data.refused[row]?.some((x) => x.file === id)) && !(approval?.file === id && approval.by === "hoca");
  return { id, file, ...view, refused, state: refused ? "eksik" : view.state };
}

/** Satırın şu anki dört kesimi, ekranın dinletip onaya verdiği biçimde. */
export const heardOf = (view) => ({ file: view.id, cut: cutsOf(view.file, view.at.slice(1)) });

const sameSound = (a, b) => a.file === b.file && sameCuts(a.cut, b.cut);
// Ret kesimle birlikte tutulur: düzeltilmişi onaylansa da yanlış kesim unutulmaz.
const withoutRefusal = (refused, row, sound) => ({
  ...refused,
  [row]: (refused[row] ?? []).filter((x) => !sameSound(x, sound)),
});
const withRefusal = (refused, row, { file, cut }) => ({
  ...refused,
  [row]: [...withoutRefusal(refused, row, { file, cut })[row], { file, cut }],
});

const cutsOf = (file, spans) => spans.map((span) => cutRange(file.sounds, span, file.ms));
const sameCuts = (a, b) => a.length === b.length && a.every((x, i) => sameCut(x, b[i]));

/**
 * Dosyanın ses listesini ya da satır başlangıçlarını değiştirir. Kesimi
 * değişen satırın onayı düşer: onay yalnızca dinlenen seslere verilmiştir.
 */
export const editFile = (id, edit) =>
  change((d) => {
    if (!d.files[id]) return d;
    const file = edit(d.files[id]);
    const views = readRows(file);
    const all = cutsOf(file, file.sounds);
    const holds = ([row, approval]) => {
      if (approval.file !== id) return true;
      const at = views[row]?.at;
      return at
        ? sameCuts(cutsOf(file, at.slice(1)), approval.cut)
        : approval.cut.every((cut) => all.some((x) => sameCut(x, cut)));
    };
    return {
      ...d,
      files: { ...d.files, [id]: file },
      rows: Object.fromEntries(Object.entries(d.rows).filter(holds)),
    };
  });

/** Satırın kendi dosyasından, varsa ondan verilmiş onayla birlikte vazgeçer; asıl kayda dönülür. */
export async function dropOwnFile(row) {
  change((d) => {
    const own = { ...d.own };
    const rows = { ...d.rows };
    if (rows[row]?.file === own[row]) delete rows[row];
    delete own[row];
    return { ...d, own, rows };
  });
  await prune();
  return loadSounds().data;
}

/**
 * Satırı onaylar: dört ses kesilip saklanır. `by`: "ben" (numarayı duydum; ön
 * elemedir, ses derste çalmaz) ya da "hoca" (sesler yazılanla aynı; derste çalar). Yeri kesin olmayan satır onaylanamaz;
 * `heard` ekranda dinlenen { file, cut }'dır; kesim bu arada değiştiyse onaylanmaz.
 * bitişik iki ses olabilecek parçayı yalnızca hoca onaylar.
 */
export async function approveRow(row, by, day, heard) {
  const { data } = loadSounds();
  const view = rowView(data, row);
  const allowed = view?.refused || view?.suspect ? by === "hoca" : view?.state !== "eksik";
  if (!view?.at || !allowed) throw new SoundError("Bu satırda beş ses kesin bulunamadı; önce düzelt.");
  const samples = await openFile(view.id);
  if (!samples) throw new SoundError("Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.");
  const [number, ...cut] = cutsOf(view.file, view.at);
  if (heard.file !== view.id || !sameCuts(heard.cut, cut)) throw new SoundError(CHANGED);
  const old = data.rows[row];
  // Hocanın onayladığı aynı sesi yeniden dinlemek onayı geri almaz.
  const keeps = old?.by === "hoca" && old.file === view.id && sameCuts(old.cut, cut);
  const approval = keeps && by !== "hoca" ? old : { file: view.id, number, cut, by, day };
  try {
    await db.put("clips", ...clipsOf(samples, row, approval));
  } catch {
    throw new SoundError("Sesler saklanamadı (depolama dolu ya da kapalı olabilir).");
  }
  change((d) => {
    const file = d.files[view.id];
    // Duyulan numaralar satırların yerini de kesinleştirir; sonraki satırlar buradan sayılır.
    const starts = { ...file.starts, [row]: view.first };
    if (by === "ben" && view.next) starts[row + 1] = view.first + 5;
    const refused = by === "hoca" ? withoutRefusal(d.refused, row, approval) : d.refused;
    return {
      ...d,
      refused,
      rows: { ...d.rows, [row]: approval },
      files: file.only === null ? { ...d.files, [view.id]: { ...file, starts } } : d.files,
    };
  });
  await prune();
  return loadSounds().data;
}

/**
 * Onayı kaldırır; satırın sesi derste çalınmaz. Önce onay silinir ki yarıda
 * kalsa da ses çalınmasın. `heard`: hocanın dinleyip yanlış bulduğu { file, cut }.
 */
export async function rejectRow(row, heard = null) {
  change((d) => {
    const rows = { ...d.rows };
    delete rows[row];
    return { ...d, rows, refused: heard ? withRefusal(d.refused, row, heard) : d.refused };
  });
  await db.remove("clips", ...rowItems(row)).catch(() => {});
  await prune();
  return loadSounds().data;
}

/**
 * Hocanın bütün kayıtlarını, sınırları ve onayları siler. Önce ses silinir:
 * yarıda kalırsa silme düğmesi ekranda durur.
 */
export async function deleteTeacherSounds() {
  closeFile();
  await db.clear("clips");
  await db.clear("files");
  // Ret kararı kalır: aynı dosya yeniden yüklenince satır yine kapalı olmalı.
  change((d) => ({ ...empty(), refused: d.refused, sends: d.sends }));
  return loadSounds().data;
}

const approvalOf = (data, id) => {
  for (const [row, approval] of Object.entries(data.rows)) {
    const i = rowItems(Number(row)).indexOf(id);
    if (i >= 0) return { file: approval.file, cut: approval.cut[i], by: approval.by };
  }
  return null;
};

/** Ögenin derste çalınacak sesi (WAV) ya da null: yalnızca hocanın onayladığı satırdan. */
export async function teacherClip(id) {
  return approvalOf(loadSounds().data, id)?.by === "hoca" ? storedClip(id) : null;
}

/** Saklanan parça; kayıttaki dosyanın kayıttaki aralığı değilse null. */
async function storedClip(id) {
  const approval = approvalOf(loadSounds().data, id);
  if (!approval) return null;
  const clip = await db.get("clips", id).catch(() => null);
  return clip && clip.file === approval.file && sameCut(clip.cut, approval.cut) ? clip.wav : null;
}

/**
 * ready: derste sesi çalınabilecek ögeler; waiting: hoca onayı bekleyen satırlar; missing: onaylı ama sesi bu cihazda
 * bulunmayan (ya da başka kesimden kalmış) satırlar; stored: cihazda hoca sesi var mı?
 */
export async function teacherStatus() {
  const { data } = loadSounds();
  const ready = new Set();
  const missing = [];
  const waiting = [];
  for (const row of Object.keys(data.rows).map(Number)) {
    const ids = rowItems(row);
    const clips = await Promise.all(ids.map(storedClip));
    if (!clips.every(Boolean)) missing.push(row);
    else if (data.rows[row].by === "hoca") ids.forEach((id) => ready.add(id));
    else waiting.push(row);
  }
  const keys = await Promise.all(["files", "clips"].map((s) => db.keys(s).catch(() => [])));
  return { ready, waiting, missing, stored: keys.some((k) => k.length > 0) };
}

/** Uzaktaki hocaya dinletilecek satırlar: numarası doğrulanmışlar ve yalnızca hocanın ayırt edebileceği kuşkulular. */
export const rowsToSend = (data) =>
  Array.from({ length: ROW_COUNT }, (_, i) => i + 1).filter((row) => {
    const view = rowView(data, row);
    if (!view || view.refused) return false;
    const approval = data.rows[row];
    return approval?.file === view.id ? approval.by !== "hoca" : Boolean(view.at && view.suspect);
  });

const SEND_PAUSE = 700; // sesler arası, ms
const SEND_ROW_PAUSE = 1600; // satırlar arası, ms

/**
 * Hocaya dinletilecek dosya: her satırda numara, ad, üstün, esre, ötre; derste
 * çalacak kesimlerin kendisi. Kayda dokunmaz. Sonuç: { wav, sent }.
 */
export async function buildReview(day) {
  const { data } = loadSounds();
  if (data.sent) throw new SoundError("Önceki gönderimin yanıtı bekleniyor.");
  const rows = rowsToSend(data);
  if (!rows.length) throw new SoundError("Hocaya dinletilecek satır yok; önce satırların numarasını doğrula.");
  const parts = [];
  const sent = { no: data.sends + 1, day, wrong: [], rows: {} };
  for (const row of rows) {
    const view = rowView(data, row);
    const approval = data.rows[row];
    const [number, ...cut] =
      approval?.file === view.id ? [approval.number, ...approval.cut] : cutsOf(view.file, view.at);
    const samples = await openFile(view.id);
    if (!samples) throw new SoundError(`${row}. satırın kaydı bu cihazda yok. Aynı dosyayı yeniden yükle.`);
    [number, ...cut].forEach((range, i) =>
      parts.push({ samples: wavSamples(cutWav(samples, RATE, range)), pause: i < 4 ? SEND_PAUSE : SEND_ROW_PAUSE }),
    );
    sent.rows[row] = { file: view.id, number, cut };
  }
  return { wav: toWav(joinParts(parts, RATE), RATE), sent };
}

/** Dosya paylaşılınca çağrılır. Aynı anda tek gönderim yanıt bekler; yanıtlar karışmaz. */
export const markSent = (sent) =>
  change((d) => {
    if (d.sent || d.sends >= sent.no) throw new SoundError(CHANGED);
    return { ...d, sent, sends: sent.no };
  });
export const cancelSent = (no) => change((d) => (d.sent?.no === no ? { ...d, sent: null } : d));
/** Hocanın yanlış dediği satırı işaretler ya da işareti kaldırır; ekran kapansa da durur. */
export const toggleWrong = (no, row) =>
  change((d) => {
    if (d.sent?.no !== no) throw new SoundError(CHANGED);
    const { wrong } = d.sent;
    return { ...d, sent: { ...d.sent, wrong: wrong.includes(row) ? wrong.filter((x) => x !== row) : [...wrong, row] } };
  });

/**
 * Hocanın uzaktan yanıtı: yanlış satırlar reddedilir, kalanı onaylanır.
 * `shown` onay sorusunda gösterilen gönderimdir; kayıttakiyle aynı değilse
 * hiçbir şey yapılmaz. Gönderildikten sonra kesimi değişen satır onaylanmaz.
 * Sonuç: { data, approved, skipped }
 */
export async function answerReview(shown, day) {
  const { data } = loadSounds();
  const isShown = (d) => JSON.stringify(d.sent) === JSON.stringify(shown);
  if (!isShown(data)) throw new SoundError(CHANGED);
  const current = (d, row, sound) => {
    if (d.rows[row]?.file === sound.file) return sameCuts(d.rows[row].cut, sound.cut);
    const view = rowView(d, row);
    return Boolean(view?.at) && sameSound(heardOf(view), sound);
  };
  const good = Object.entries(shown.rows)
    .map(([row, sound]) => [Number(row), sound])
    .filter(([row]) => !shown.wrong.includes(row));
  const approved = [];
  const skipped = [];
  for (const [row, sound] of good) {
    if (!current(data, row, sound) || (rowView(data, row)?.refused && fileOfRow(data, row) === sound.file)) {
      skipped.push(row);
      continue;
    }
    // Yalnızca hocaya sorulan (kuşkulu) satırın sesi henüz kesilip saklanmamıştır.
    if (data.rows[row]?.file !== sound.file) {
      const samples = await openFile(sound.file);
      if (!samples) throw new SoundError("Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.");
      await db.put("clips", ...clipsOf(samples, row, sound)).catch(() => {
        throw new SoundError("Sesler saklanamadı (depolama dolu ya da kapalı olabilir).");
      });
    }
    approved.push(row);
  }
  const removed = [];
  change((d) => {
    if (!isShown(d) || approved.some((row) => !current(d, row, shown.rows[row]))) throw new SoundError(CHANGED);
    const rows = { ...d.rows };
    let { refused } = d;
    for (const row of approved) rows[row] = { ...shown.rows[row], by: "hoca", day };
    for (const row of shown.wrong) {
      refused = withRefusal(refused, row, shown.rows[row]);
      if (rows[row]?.file !== shown.rows[row].file) continue;
      delete rows[row];
      removed.push(row);
    }
    return { ...d, rows, refused, sent: null };
  });
  if (removed.length) await db.remove("clips", ...removed.flatMap(rowItems)).catch(() => {});
  await prune();
  return { data: loadSounds().data, approved, skipped };
}

/** Kullanıcının kendi kaydı: öge başına yalnızca sonuncusu tutulur. */
export const getTake = (id) => db.get("takes", id).then((t) => t?.wav ?? null, () => null);
export async function saveTake(id, samples) {
  const wav = toWav(samples, RATE);
  try {
    await db.put("takes", { id, wav });
  } catch {
    throw new SoundError("Kaydın saklanamadı (depolama dolu ya da kapalı olabilir).");
  }
  return wav;
}

/**
 * Ayet kaydı: ilk kayıt değişmeden saklanır, son kayıt yenisiyle değişir.
 * { first, last }: { wav, day } ya da null; tek kayıt varsa o ilk kayıttır.
 */
const firstId = (id) => `${id}-ilk`;
export async function getVerseTakes(id) {
  const [first, last] = await Promise.all([firstId(id), id].map((key) => db.get("takes", key)));
  return { first: first ?? null, last: last ?? null };
}
export async function saveVerseTake(id, samples, day) {
  const wav = toWav(samples, RATE);
  try {
    // İlk kayıt okunamıyorsa üstüne yazılmaz; hata söylenir.
    await db.change("takes", (store) => {
      const first = store.get(firstId(id));
      first.onsuccess = () => store.put({ id: first.result ? id : firstId(id), wav, day });
    });
  } catch {
    throw new SoundError("Kaydın saklanamadı (depolama dolu ya da kapalı olabilir).");
  }
  return getVerseTakes(id);
}
/** Son kaydı, o yoksa ilk kaydı siler. */
export async function deleteVerseTake(id) {
  const { last } = await getVerseTakes(id);
  await db.remove("takes", last ? id : firstId(id));
  return getVerseTakes(id);
}

export const deleteTake = (id) => db.remove("takes", id);
export const countTakes = () => db.keys("takes").then((k) => k.length, () => 0);
export const deleteTakes = () => db.clear("takes");
