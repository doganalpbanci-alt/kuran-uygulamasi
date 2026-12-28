import { readJson, writeJson } from "./storage";

const PROGRESS_KEY = "quran-app:progress";

// Şekil: { [surahId]: { verseNumber, contTime, contReciter, contVerse, mealTime } }
// — hepsi isteğe bağlı.
//   verseNumber: ayet ayet dinlemede son ayet
//   contTime:    kesintisiz tilavette saniye; contReciter kârisinin kaydına göre
//   contVerse:   kesintisiz tilavette son ayet (başka kâride buradan sürer)
//   mealTime:    Türkçe meal sesinde saniye
// 2026-12'den önceki sürüm yalnızca verseNumber yazabiliyordu; o kayıtlar da
// aynı alandan okunur. Tanınmayan alanlar korunur.

export function getProgress(surahId) {
  const all = readJson(PROGRESS_KEY, {});
  return all[surahId] ?? null;
}

/** Verilen alanları günceller; diğer dinleme biçimlerinin konumu korunur. */
export function saveProgress(surahId, patch) {
  const all = readJson(PROGRESS_KEY, {});
  writeJson(PROGRESS_KEY, {
    ...all,
    [surahId]: { ...all[surahId], ...patch },
  });
}

/**
 * Verilen alanları siler; bir dinleme biçimi bitince diğerlerinin konumu
 * kalır. Alan kalmayınca surenin kaydı da silinir.
 */
export function clearProgress(surahId, fields) {
  const { [surahId]: current, ...rest } = readJson(PROGRESS_KEY, {});
  const kept = Object.fromEntries(
    Object.entries(current ?? {}).filter(([key]) => !fields.includes(key)),
  );
  writeJson(
    PROGRESS_KEY,
    Object.keys(kept).length ? { ...rest, [surahId]: kept } : rest,
  );
}
