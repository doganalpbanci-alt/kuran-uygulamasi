import { digest, makeDb } from "../idb.js";
import { keepCopy } from "./store.js";
import { cutRange, ROW_COUNT, cutWav, findSounds, findStarts, readRows, rowItems, toWav } from "./teacher.js";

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

const NEWER = "Ses kaydı uygulamanın daha yeni bir sürümüne ait. Önce uygulamayı güncelle.";

const empty = () => ({ v: VERSION, main: null, own: {}, files: {}, rows: {}, refused: {} });

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isSpan = (v) => Array.isArray(v) && v.length >= 2 && v.every(Number.isFinite) && v[0] < v[1];
const isSpans = (v) => Array.isArray(v) && v.every(isSpan);
const isFile = (f) =>
  isObject(f) && Number.isFinite(f.ms) && isSpans(f.sounds) && isSpans(f.dropped) && isObject(f.starts) &&
  Object.values(f.starts).every((k) => Number.isInteger(k) && k >= 0 && k < f.sounds.length) &&
  Array.isArray(f.checked) && (f.only === null || Number.isInteger(f.only));
const isRow = (r) => isObject(r) && typeof r.file === "string" && isSpans(r.cut) && r.cut.length === 4;
const isRecord = (d) =>
  isObject(d) && (d.main === null || typeof d.main === "string") && isObject(d.own) &&
  isObject(d.files) && Object.values(d.files).every(isFile) &&
  isObject(d.rows) && Object.entries(d.rows).every(([n, r]) => n >= 1 && n <= ROW_COUNT && isRow(r)) &&
  isObject(d.refused) && Object.values(d.refused).every(Array.isArray);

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
 * Hocanın bu dosyada yanlış bulduğu satır (`refused`) onu hoca onaylayana ya
 * da yeni dosya gelene kadar eksik sayılır.
 */
export function rowView(data, row) {
  const id = fileOfRow(data, row);
  const file = id && data.files[id];
  if (!file) return null;
  const view = readRows(file)[row];
  const refused = Boolean(data.refused[row]?.includes(id));
  return { id, file, ...view, refused, state: refused ? "eksik" : view.state };
}

/** Dosyanın ses listesini ya da satır başlangıçlarını değiştirir. Onaylanmış kesimler değişmez. */
export const editFile = (id, edit) =>
  change((d) => (d.files[id] ? { ...d, files: { ...d.files, [id]: edit(d.files[id]) } } : d));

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
 * Satırı onaylar: dört ses kesilip saklanır. `by`: "ben" (numarayı duydum)
 * ya da "hoca" (sesler yazılanla aynı). Yeri kesin olmayan satır onaylanamaz;
 * bitişik iki ses olabilecek parçayı yalnızca hoca onaylar.
 */
export async function approveRow(row, by, day) {
  const { data } = loadSounds();
  const view = rowView(data, row);
  const allowed = view?.refused || view?.suspect ? by === "hoca" : view?.state !== "eksik";
  if (!view?.at || !allowed) throw new SoundError("Bu satırda beş ses kesin bulunamadı; önce düzelt.");
  const samples = await openFile(view.id);
  if (!samples) throw new SoundError("Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.");
  const cut = view.at.slice(1).map((span) => cutRange(view.file.sounds, span, view.file.ms));
  const approval = { file: view.id, cut, by, day };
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
    const refused = { ...d.refused, [row]: (d.refused[row] ?? []).filter((x) => x !== view.id) };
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
 * kalsa da ses çalınmasın. `byTeacher`: hoca sesi yanlış buldu.
 */
export async function rejectRow(row, byTeacher = false) {
  change((d) => {
    const rows = { ...d.rows };
    delete rows[row];
    const list = [...new Set([...(d.refused[row] ?? []), fileOfRow(d, row)])];
    return { ...d, rows, refused: byTeacher ? { ...d.refused, [row]: list } : d.refused };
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
  change(empty);
  return loadSounds().data;
}

const sameCut = (a, b) => a[0] === b[0] && a[1] === b[1];
const approvalOf = (data, id) => {
  for (const [row, approval] of Object.entries(data.rows)) {
    const i = rowItems(Number(row)).indexOf(id);
    if (i >= 0) return { file: approval.file, cut: approval.cut[i] };
  }
  return null;
};

/**
 * Ögenin onaylı hoca sesi (WAV) ya da null. Saklanan parça, onaylanan
 * dosyanın onaylanan aralığı değilse çalınmaz.
 */
export async function teacherClip(id) {
  const approval = approvalOf(loadSounds().data, id);
  if (!approval) return null;
  const clip = await db.get("clips", id).catch(() => null);
  return clip && clip.file === approval.file && sameCut(clip.cut, approval.cut) ? clip.wav : null;
}

/**
 * ready: derste sesi çalınabilecek ögeler; missing: onaylı ama sesi bu cihazda
 * bulunmayan (ya da başka kesimden kalmış) satırlar; stored: cihazda hoca sesi var mı?
 */
export async function teacherStatus() {
  const { data } = loadSounds();
  const ready = new Set();
  const missing = [];
  for (const row of Object.keys(data.rows).map(Number)) {
    const ids = rowItems(row);
    const clips = await Promise.all(ids.map((id) => teacherClip(id)));
    if (clips.every(Boolean)) ids.forEach((id) => ready.add(id));
    else missing.push(row);
  }
  const keys = await Promise.all(["files", "clips"].map((s) => db.keys(s).catch(() => [])));
  return { ready, missing, stored: keys.some((k) => k.length > 0) };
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
export const deleteTake = (id) => db.remove("takes", id);
export const countTakes = () => db.keys("takes").then((k) => k.length, () => 0);
export const deleteTakes = () => db.clear("takes");
