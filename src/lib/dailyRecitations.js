import data from "../data/daily-recitations.json";
import { getEntry } from "./dataStore";

/**
 * Kur'an tabanlı öğeler (İhlâs/Felâk/Nâs, Âyetü'l-Kürsî, Âmenerrasûlü,
 * Mülk, Haşr son 3 âyet) src/data/index.json'daki entryId'lere işaret
 * eder — metin doğrulanmış Kur'an hattından gelir, burada tekrar
 * yazılmaz. Hadis kaynaklı zikir/dualar kendi Arapça/okunuş/meal
 * alanlarını taşır.
 */
export const DAILY_RECITATIONS = data.items;

/** Ana sekmeler: iki sabit hadis kaynaklı liste + kullanıcının kendi rutini. */
export const DAILY_CATEGORIES = [
  { id: "okumalar", label: "Günlük Okumalar" },
  { id: "dualar", label: "Dualar" },
  { id: "rutinim", label: "Rutinim" },
];

/**
 * Vakit filtre çipleri. Yalnızca bu üçü — namaz_sonrasi ayrı bir çip
 * değil, kartta bilgi olarak görünür ama filtrelenemez (istenen budur).
 */
export const TIME_TAGS = [
  { id: "sabah_rutini", label: "Sabah Rutini" },
  { id: "gece_rutini", label: "Gece Rutini" },
  { id: "gun_ici", label: "Gün İçi" },
];

const TAG_LABELS = {
  sabah_rutini: "Sabah Rutini",
  gece_rutini: "Gece Rutini",
  namaz_sonrasi: "Namaz Sonrası",
  gun_ici: "Gün İçi",
};

const GRADE_LABELS = {
  sahih: "Sahih",
  "hasen-sahih": "Hasen sahih",
  hasen: "Hasen",
  ihtilafli: "Tartışmalı",
  zayif: "Zayıf",
};

/** Hadisin derecesi; veride yoksa null. */
export function gradeLabel(item) {
  return GRADE_LABELS[item.grade] ?? null;
}

export function tagLabel(tag) {
  return TAG_LABELS[tag] ?? tag;
}

/** type: "quran" öğesinin bağlı olduğu bölüm; henüz çekilmemişse null. */
export function quranEntryFor(item) {
  return item.entryId != null ? getEntry(item.entryId) : null;
}

/** type: "quran-group" öğesindeki bölümlerden mevcut olanlar. */
export function quranGroupEntries(item) {
  return (item.entryIds ?? [])
    .map((id) => getEntry(id))
    .filter((e) => e != null);
}

/** Bir öğenin okunmaya hazır olup olmadığı (veri dosyaları çekilmiş mi). */
export function isItemReady(item) {
  if (item.type === "dhikr") return true;
  if (item.type === "quran") return quranEntryFor(item) != null;
  if (item.type === "quran-group") {
    return (
      item.entryIds.length > 0 &&
      quranGroupEntries(item).length === item.entryIds.length
    );
  }
  return false;
}

/** Kullanıcının Sureler ekranından/Rutin ekle menüsünden seçtiği sabit dua öğesi. */
export function builtinDhikrById(id) {
  return (
    DAILY_RECITATIONS.find((it) => it.type === "dhikr" && it.id === id) ??
    null
  );
}

/**
 * Kullanıcının rutinine eklediği bir sureyi "quran" tipi görüntülenebilir bir
 * öğeye çevirir; ENTRIES içinde artık bulunmuyorsa null döner.
 */
export function routineQuranDisplayItem(entryId) {
  const entry = quranEntryFor({ entryId });
  if (!entry) return null;
  return {
    id: `routine-quran-${entryId}`,
    category: "rutinim",
    type: "quran",
    name: entry.name,
    occasion: "Kişisel rutinin",
    repeat: "—",
    source: "Kendi eklediğin",
    tags: [],
    entryId,
  };
}

/**
 * lib/routine.js'teki { type, refId } kayıtlarını görüntülenebilir öğelere
 * çevirir; artık geçerli olmayanları (silinmiş referans) eler.
 */
export function resolveRoutineRefs(refs) {
  return refs
    .map((it) =>
      it.type === "dhikr"
        ? builtinDhikrById(it.refId)
        : routineQuranDisplayItem(it.refId),
    )
    .filter((it) => it != null);
}
