import { keepRefusals } from "./learn/refusals";
import { readJson, writeJson } from "./storage";

/**
 * Yedekleme: `quran-app:` ile başlayan bütün localStorage kayıtları tek bir
 * JSON dosyasında. Değerler ham metin olarak taşınır, bu yüzden geri
 * yüklenen kayıt birebir aynıdır ve sonradan eklenen anahtarlar burada
 * hiçbir şey değiştirmeden yedeğe girer.
 *
 * Dosya: { type, version, createdAt, checksum, data: { [anahtar]: metin } }
 */
const PREFIX = "quran-app:";
const TYPE = "quran-app-backup";
const VERSION = 1;
const LAST_BACKUP_KEY = "quran-app:last-backup";
const SOUNDS_KEY = "quran-app:learn-sounds";
const REMIND_AFTER_DAYS = 30;
const MAX_FILE_SIZE = 50 * 1024 * 1024;

/** Kullanıcıya olduğu gibi gösterilebilen hata. */
export class BackupError extends Error {}

function readRecords() {
  const records = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith(PREFIX)) records[key] = localStorage.getItem(key);
  }
  return records;
}

// Sağlama toplamı, yarım inmiş ya da elle değişmiş dosyayı yakalar.
async function checksumOf({ version, createdAt, data }) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([version, createdAt, data]),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Yedek dosyasını üretir: { text, createdAt }. Kayıtlara dokunmaz. */
export async function createBackup(now = new Date()) {
  const createdAt = now.toISOString();
  // Yedek kendi tarihini de taşır; cihaza ise indirme başlayınca
  // recordBackup yazar ki başarısız deneme yedek alınmış gibi görünmesin.
  const data = { ...readRecords(), [LAST_BACKUP_KEY]: JSON.stringify(createdAt) };
  const backup = { version: VERSION, createdAt, data };
  const text = JSON.stringify(
    { type: TYPE, ...backup, checksum: await checksumOf(backup) },
    null,
    2,
  );
  return { text, createdAt };
}

export function recordBackup(createdAt) {
  writeJson(LAST_BACKUP_KEY, createdAt);
}

const isPlainObject = (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Dosya metnini doğrular; hiçbir kayda dokunmaz. */
export async function parseBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError("Dosya okunamadı: bozuk ya da yarım inmiş olabilir.");
  }
  if (!isPlainObject(file) || file.type !== TYPE) {
    throw new BackupError("Bu dosya bu uygulamanın yedeği değil.");
  }
  if (Number.isInteger(file.version) && file.version > VERSION) {
    throw new BackupError(
      "Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle.",
    );
  }
  const valid =
    file.version === VERSION &&
    typeof file.createdAt === "string" &&
    !Number.isNaN(Date.parse(file.createdAt)) &&
    isPlainObject(file.data) &&
    Object.entries(file.data).every(
      ([key, value]) => key.startsWith(PREFIX) && typeof value === "string",
    ) &&
    file.checksum === (await checksumOf(file));
  if (!valid) {
    throw new BackupError("Yedek dosyası bozuk ya da sonradan değiştirilmiş.");
  }
  return { createdAt: file.createdAt, data: file.data };
}

export async function readBackupFile(file) {
  if (file.size > MAX_FILE_SIZE) {
    throw new BackupError("Bu dosya bu uygulamanın yedeği değil.");
  }
  let text;
  try {
    text = await file.text();
  } catch {
    throw new BackupError("Dosya açılamadı. Yeniden seçmeyi dene.");
  }
  return parseBackup(text);
}

/**
 * Yedekteki kayıtları yazar. Yedekte bulunmayan anahtarlar silinmez: eski
 * bir yedek, sonradan eklenen bir bölümün ilerlemesini götürmemeli.
 * Tek istisna hocanın ret kararıdır: bu cihazdaki ret, eski yedekle kalkmaz.
 * Herhangi bir yazma başarısız olursa bütün kayıtlar eski hâline döner.
 */
export function applyBackup({ data }) {
  const written = []; // [anahtar, eski değer]
  try {
    for (const [key, value] of Object.entries(data)) {
      const old = localStorage.getItem(key);
      localStorage.setItem(key, key === SOUNDS_KEY ? keepRefusals(old, value) : value);
      written.push([key, old]);
    }
  } catch {
    // Yalnızca değişen kayıtlar, sondan başa geri alınıyor: her adım daha
    // önce depolamaya sığmış bir duruma döner, hiçbir kayıt boşta kalmaz.
    try {
      for (const [key, old] of written.reverse()) {
        if (old === null) localStorage.removeItem(key);
        else localStorage.setItem(key, old);
      }
    } catch {
      throw new BackupError(
        "Geri yükleme yarıda kaldı ve bazı kayıtlar eski hâline dönemedi. Yedek dosyanı silme; depolamada yer açıp yeniden dene.",
      );
    }
    throw new BackupError(
      "Geri yükleme tamamlanamadı (depolama dolu olabilir). Mevcut kayıtların değişmedi.",
    );
  }
}

function learnedCount(raw) {
  try {
    return Object.keys(JSON.parse(raw).items).length;
  } catch {
    return 0;
  }
}

/**
 * Onay ekranındaki sayılar; `data` verilmezse mevcut kayıtlar.
 * Hiç bulunmayan kayıt null'dır: geri yüklemede ona dokunulmaz.
 * `learned` yalnızca Öğren kullanılmışsa vardır.
 */
export function summarize(data = readRecords()) {
  const count = (key) => {
    if (!(PREFIX + key in data)) return null;
    try {
      return Object.keys(JSON.parse(data[PREFIX + key]) ?? {}).length;
    } catch {
      return 0;
    }
  };
  return {
    readDays: count("completed-dates"),
    favorites: count("favorites"),
    bookmarks: count("bookmarks"),
    routine: count("daily-routine"),
    ...(PREFIX + "learn" in data ? { learned: learnedCount(data[PREFIX + "learn"]) } : {}),
  };
}

export function getLastBackupDate() {
  const date = new Date(readJson(LAST_BACKUP_KEY, null) ?? NaN);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Kaybedilecek kayıt varsa ve yedek yoksa ya da eskiyse. */
export function isBackupDue(now = new Date()) {
  try {
    // Ayarlar yeniden seçilebilir, paketler dosyasından yüklenir, sabah/akşam sayaçları günlüktür;
    // geri kalan her kayıt, sonradan eklenecek bölümlerinki de dahil, yedeğe değer.
    const ignored = [PREFIX + "prefs", PREFIX + "packages", PREFIX + "adhkar", LAST_BACKUP_KEY];
    if (Object.keys(readRecords()).every((key) => ignored.includes(key))) {
      return false;
    }
  } catch {
    return false; // Depolama kapalı: yedeklenecek bir şey yok.
  }
  const last = getLastBackupDate();
  return !last || now - last > REMIND_AFTER_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Tarayıcıdan, yer açmak için kayıtları kendiliğinden silmemesini ister.
 * Sonuç: true (kalıcı), false (reddedildi), null (desteklenmiyor).
 */
export async function requestPersistence() {
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
