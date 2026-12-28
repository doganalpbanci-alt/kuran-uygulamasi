import manifestUrl from "../data/packages.json?url&no-inline";
import { readJson, writeJson } from "./storage";

/**
 * Kişisel paketler: herkese açık siteye konamayan veriler (Diyanet yazımlı
 * metin) uygulamayla gelmez; kullanıcı dosyayı Ayarlar'dan bir kez yükler.
 *
 * Uygulamada yalnızca onaylı paketin SHA-256 özeti durur
 * (src/data/packages.json). Özeti tutmayan dosya hiç açılmaz; saklanan
 * paket de her açılışta yeniden denetlenir. Böylece tek harekesi değişmiş
 * bir metin ekrana gelemez.
 */
const DB_NAME = "quran-app";
const STORE = "packages";
// Yedeğe girer: yeni cihazda paketin eksik olduğu buradan anlaşılır.
const RECORD_KEY = "quran-app:packages";
const MAX_FILE_SIZE = 200 * 1024 * 1024;
const FILE_TYPE = "quran-app-package";

/** Kullanıcıya olduğu gibi gösterilebilen hata. */
export class PackageError extends Error {}

const promisify = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function withDb(run) {
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () =>
    open.result.createObjectStore(STORE, { keyPath: "kind" });
  const db = await promisify(open);
  try {
    return await run(db);
  } finally {
    db.close();
  }
}

const readStored = (kind) =>
  withDb((db) =>
    promisify(db.transaction(STORE).objectStore(STORE).get(kind)),
  );

const writeStored = (record) =>
  withDb(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(record);
        // Yazma ancak işlem tamamlanınca kesinleşir; kota hatası da burada çıkar.
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      }),
  );

async function digest(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

let manifestPromise = null;
/** Onaylı paketler: { [tür]: { version, sha256 } | null }. */
function approvedPackages() {
  manifestPromise ??= fetch(manifestUrl).then((res) => {
    if (!res.ok) throw new Error(`Paket listesi okunamadı (${res.status})`);
    return res.json();
  });
  manifestPromise.catch(() => (manifestPromise = null));
  return manifestPromise;
}

const parse = (bytes) => JSON.parse(new TextDecoder().decode(bytes));

function looksLikePackage(bytes) {
  try {
    return parse(bytes)?.type === FILE_TYPE;
  } catch {
    return false;
  }
}

const loaded = new Map();

/** Dosyayı denetleyip saklar. Reddedilen dosya mevcut paketi değiştirmez. */
export async function installPackage(file) {
  if (file.size > MAX_FILE_SIZE) {
    throw new PackageError("Bu dosya uygulamanın paketi değil.");
  }
  let bytes;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new PackageError("Dosya açılamadı. Yeniden seçmeyi dene.");
  }
  let approved;
  try {
    approved = await approvedPackages();
  } catch {
    throw new PackageError(
      "Onaylı paket listesi okunamadı. İnternete bağlanıp yeniden dene.",
    );
  }
  const sha256 = await digest(bytes);
  const match = Object.entries(approved).find(([, p]) => p?.sha256 === sha256);
  if (!match) {
    throw new PackageError(
      looksLikePackage(bytes)
        ? "Bu paket onaylı sürümle aynı değil: bozuk, değiştirilmiş ya da başka bir sürüme ait olabilir. Yüklenmedi."
        : "Bu dosya uygulamanın paketi değil.",
    );
  }
  const [kind, { version }] = match;
  try {
    await writeStored({ kind, version, sha256, bytes });
  } catch {
    throw new PackageError(
      "Paket saklanamadı (depolama dolu ya da kapalı olabilir).",
    );
  }
  loaded.delete(kind);
  writeJson(RECORD_KEY, { ...readJson(RECORD_KEY, {}), [kind]: version });
  return { kind, version };
}

async function open(kind) {
  const stored = await readStored(kind);
  if (!stored) return { state: "none", data: null };
  let approved;
  try {
    approved = (await approvedPackages())[kind];
  } catch {
    return { state: "unchecked", data: null };
  }
  if (approved?.sha256 !== stored.sha256) return { state: "outdated", data: null };
  if ((await digest(stored.bytes)) !== stored.sha256) {
    return { state: "damaged", data: null };
  }
  return { state: "ready", version: stored.version, data: parse(stored.bytes) };
}

/**
 * Yüklü paket: { state, version, data }.
 *   ready    — denetimden geçti, `data` kullanılabilir
 *   none     — hiç yüklenmemiş
 *   missing  — daha önce yüklenmiş ama bu cihazda yok (ör. yedekten dönüldü)
 *   outdated — uygulama artık başka bir sürüm bekliyor
 *   unchecked — onay listesi okunamadı; paket sağlam olabilir
 *   damaged  — saklanan dosya bozulmuş ya da okunamıyor
 */
export async function getPackage(kind) {
  if (!loaded.has(kind)) {
    loaded.set(
      kind,
      open(kind).catch(() => ({ state: "damaged", data: null })),
    );
  }
  const result = await loaded.get(kind);
  // Başarısız sonuç saklanmaz; bir sonraki açılışta yeniden denenir.
  if (result.state !== "ready") loaded.delete(kind);
  const known = Boolean(readJson(RECORD_KEY, {})?.[kind]);
  if (result.state === "none" && known) return { ...result, state: "missing" };
  // Depolama kapalıysa ve hiç paket yüklenmemişse bozuk bir şey yoktur.
  if (result.state === "damaged" && !known) return { ...result, state: "none" };
  return result;
}
