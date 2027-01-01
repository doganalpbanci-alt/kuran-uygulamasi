import data from "../data/daily-recitations.json";
import { localDateString, readJson, writeJson } from "./storage";

/**
 * Sabah ve akşam duaları. Sıra ve tekrar sayıları verideki `adhkar`
 * listesinden gelir; dua metni `items` içindeki öğenin kendisidir.
 *
 * Sayaç kaydı: `quran-app:adhkar` = { day, sabah: { [id]: n }, aksam: { [id]: n } }.
 * Yalnızca içinde bulunulan gün tutulur; yeni günde sıfırdan başlar.
 */
const KEY = "quran-app:adhkar";

/** Gün 03.00'te döner: gece yarısından sonra okunan, biten akşamındır. */
const DAY_START_HOUR = 3;

export const ADHKAR_PERIODS = [
  {
    id: "sabah",
    label: "Sabah",
    title: "Sabah Duaları",
    icon: "🌅",
    when: "En uygun vakti imsaktan güneş doğana kadardır; kaçırırsan sonra da okuyabilirsin.",
  },
  {
    id: "aksam",
    label: "Akşam",
    title: "Akşam Duaları",
    icon: "🌙",
    when: "En uygun vakti ikindiden güneş batana kadardır; kaçırırsan gece de okuyabilirsin.",
  },
];

const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

export function adhkarDay(now = new Date()) {
  const shifted = new Date(now);
  shifted.setHours(shifted.getHours() - DAY_START_HOUR);
  return localDateString(shifted);
}

/**
 * Bir vakitte okunacak öğeler, gösterim sırasıyla. `target` tekrar sayısı,
 * `text` o vaktin metnidir (akşam lafzı farklıysa `evening`).
 */
export function adhkarItems(period) {
  return data.adhkar
    .filter((ref) => ref[period])
    .map((ref) => {
      const item = data.items.find((i) => i.id === ref.id);
      return {
        item,
        target: ref[period],
        text: (period === "aksam" && item.evening) || item,
      };
    });
}

/** Bugünün sayaçları; eski güne ait ya da bozuk kayıt boş sayılır. */
export function getAdhkarCounts(now = new Date()) {
  const day = adhkarDay(now);
  const saved = readJson(KEY, null);
  const valid = isRecord(saved) && saved.day === day;
  const part = (period) => (valid && isRecord(saved[period]) ? saved[period] : {});
  return { day, sabah: part("sabah"), aksam: part("aksam") };
}

// Depolama yazılamıyorsa (dolu, kapalı) sayaç uygulama açıkken yine işlesin.
let unsaved = null;

/** Sayacı yazar (0 sıfırlar) ve güncel kaydı döndürür. */
function setCount(period, id, next, now) {
  const counts =
    unsaved?.day === adhkarDay(now) ? unsaved : getAdhkarCounts(now);
  const updated = {
    ...counts,
    [period]: { ...counts[period], [id]: next(counts[period][id] || 0) },
  };
  writeJson(KEY, updated);
  const saved = JSON.stringify(readJson(KEY, null)) === JSON.stringify(updated);
  unsaved = saved ? null : updated;
  return updated;
}

export function countAdhkar(period, id, target, now = new Date()) {
  return setCount(period, id, (n) => Math.min(n + 1, target), now);
}

export function resetAdhkar(period, id, now = new Date()) {
  return setCount(period, id, () => 0, now);
}
