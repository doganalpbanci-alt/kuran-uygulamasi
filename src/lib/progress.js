import { readJson, writeJson } from "./storage";

const PROGRESS_KEY = "quran-app:progress";

// Şekil: { [surahId]: { verseNumber, contTime, mealTime } } — hepsi isteğe bağlı.
//   verseNumber: ayet ayet dinlemede son ayet
//   contTime:    kesintisiz tilavette saniye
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

export function clearProgress(surahId) {
  const all = readJson(PROGRESS_KEY, {});
  const next = { ...all };
  delete next[surahId];
  writeJson(PROGRESS_KEY, next);
}
