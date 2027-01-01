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

const NEWER = "Ses kaydı uygulamanın daha yeni bir sürümüne ait. Önce uygulamayı güncelle.";

const empty = () => ({ v: VERSION, main: null, own: {}, files: {}, rows: {}, refused: {}, sent: null });

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isSpan = (v) => Array.isArray(v) && v.length >= 2 && v.every(Number.isFinite) && v[0] < v[1];
const isSpans = (v) => Array.isArray(v) && v.every(isSpan);
const isFile = (f) =>
  isObject(f) && Number.isFinite(f.ms) && isSpans(f.sounds) && isSpans(f.dropped) && isObject(f.starts) &&
  Object.values(f.starts).every((k) => Number.isInteger(k) && k >= 0 && k < f.sounds.length) &&
  Array.isArray(f.checked) && (f.only === null || Number.isInteger(f.only));
const isRow = (r) => isObject(r) && typeof r.file === "string" && isSpans(r.cut) && r.cut.length === 4 && isSpan(r.number);
const isSent = (s) =>
  isObject(s) && Number.isInteger(s.day) && isObject(s.rows) &&
  Object.values(s.rows).every((r) => isObject(r) && typeof r.file === "string" && isSpans(r.cut));
const isRecord = (d) =>
  isObject(d) && (d.main === null || typeof d.main === "string") && isObject(d.own) &&
  isObject(d.files) && Object.values(d.files).every(isFile) &&
  isObject(d.rows) && Object.entries(d.rows).every(([n, r]) => n >= 1 && n <= ROW_COUNT && isRow(r)) &&
  isObject(d.refused) && Object.values(d.refused).every(Array.isArray) &&
  (d.sent === null || isSent(d.sent));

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
 * bitişik iki ses olabilecek parçayı yalnızca hoca onaylar.
 */
export async function approveRow(row, by, day) {
  const { data } = loadSounds();
  const view = rowView(data, row);
  const allowed = view?.refused || view?.suspect ? by === "hoca" : view?.state !== "eksik";
  if (!view?.at || !allowed) throw new SoundError("Bu satırda beş ses kesin bulunamadı; önce düzelt.");
  const samples = await openFile(view.id);
  if (!samples) throw new SoundError("Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.");
  const [number, ...cut] = cutsOf(view.file, view.at);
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
  // Ret kararı kalır: aynı dosya yeniden yüklenince satır yine kapalı olmalı.
  change((d) => ({ ...empty(), refused: d.refused }));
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
 * Hocaya dinletilecek dosya: her satırda numara, ad, üstün, esre, ötre. Derste
 * çalacak parçaların kendisi birleştirilir. Sonuç: { wav, sent }; `sent`
 * gönderilen kesimleri tutar, onay yalnızca onlara verilir.
 */
export async function buildReview(day) {
  // Kuşkulu satırın sesi de kesilip saklanır; hoca onaylayana kadar çalmaz.
  const before = loadSounds().data;
  const rows = rowsToSend(before);
  if (!rows.length) throw new SoundError("Hocaya dinletilecek satır yok; önce satırların numarasını doğrula.");
  for (const row of rows) {
    const view = rowView(before, row);
    if (before.rows[row]?.file === view.id) continue;
    const samples = await openFile(view.id);
    if (!samples) throw new SoundError("Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.");
    const [number, ...cut] = cutsOf(view.file, view.at);
    const approval = { file: view.id, number, cut, by: "bekliyor", day };
    try {
      await db.put("clips", ...clipsOf(samples, row, approval));
    } catch {
      throw new SoundError("Sesler saklanamadı (depolama dolu ya da kapalı olabilir).");
    }
    change((d) => ({ ...d, rows: { ...d.rows, [row]: approval } }));
  }
  const { data } = loadSounds();
  const parts = [];
  const sent = { day, rows: {} };
  for (const row of rows) {
    const { file, number, cut } = data.rows[row];
    const samples = await openFile(file);
    const clips = await Promise.all(rowItems(row).map(storedClip));
    if (!samples || !clips.every(Boolean)) {
      throw new SoundError(`${row}. satırın sesi bu cihazda yok. Aynı dosyayı yeniden yükle.`);
    }
    const sounds = [cutWav(samples, RATE, number), ...clips].map(wavSamples);
    sounds.forEach((x, i) => parts.push({ samples: x, pause: i < 4 ? SEND_PAUSE : SEND_ROW_PAUSE }));
    sent.rows[row] = { file, cut };
  }
  return { wav: toWav(joinParts(parts, RATE), RATE), sent };
}

/** Dosya paylaşılınca çağrılır: hocanın yanıtı bu kesimlere uygulanacaktır. */
export const markSent = (sent) => change((d) => ({ ...d, sent }));

/**
 * Hocanın uzaktan yanıtı: `wrong` satırları reddedilir, kalanı onaylanır.
 * Gönderildikten sonra kesimi değişen ya da reddedilen satıra dokunulmaz.
 * Sonuç: { data, approved, skipped }
 */
export async function answerReview(wrong, day) {
  const approved = [];
  const skipped = [];
  const refusedRows = [];
  change((d) => {
    const rows = { ...d.rows };
    const refused = { ...d.refused };
    for (const [key, { file, cut }] of Object.entries(d.sent?.rows ?? {})) {
      const row = Number(key);
      const now = rows[row];
      const same = now?.file === file && sameCuts(now.cut, cut);
      if (wrong.includes(row)) {
        // Ret dosyaya verilir; satır bu arada değişmiş olsa da korunur.
        refused[row] = [...new Set([...(refused[row] ?? []), file])];
        if (now?.file === file) {
          delete rows[row];
          refusedRows.push(row);
        }
      } else if (same && !refused[row]?.includes(file)) {
        rows[row] = { ...now, by: "hoca", day };
        approved.push(row);
      } else skipped.push(row);
    }
    return { ...d, rows, refused, sent: null };
  });
  if (refusedRows.length) await db.remove("clips", ...refusedRows.flatMap(rowItems)).catch(() => {});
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
export const deleteTake = (id) => db.remove("takes", id);
export const countTakes = () => db.keys("takes").then((k) => k.length, () => 0);
export const deleteTakes = () => db.clear("takes");
