import { loadVerses } from "../dataStore";
import { getPrefs } from "../prefs";
import { RECITERS, getReciter, getTimedWords, verseAudioUrl } from "../recitation";
import data from "../../data/ilk-sureler.json";
import voices from "../../data/sure-ses.json";
import { verseClip, wordClip } from "./audio.js";
import { PAUSES, stopSound } from "./syllables.js";

/**
 * Sure okuma ekranının verisi. Dersler ve tecvid yerleri scripts/build-sureler.mjs'ten, kelime takibinin
 * güvenilirliği scripts/check-word-audio.mjs'ten gelir; burada kural ya da yer hesaplanmaz.
 */
export const SURAHS = [...new Set(Object.keys(data.verses).map((key) => Number(key.split(":")[0])))];
export const PLACES_SOURCE = data.source;
export const verseCount = (surah) => Object.keys(data.verses).filter((key) => key.startsWith(`${surah}:`)).length;

/** Kelimenin harflerinin metindeki yerleri: [[başlangıç, bitiş]]; işaretler harfe dahildir. */
function letterRanges(text) {
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === " ") continue;
    if (/\p{M}/u.test(text[i])) out.at(-1)[1] = i + 1;
    else out.push([i, i + 1]);
  }
  return out;
}

/**
 * Ayet: { marked, places, words } ya da pakette yoksa null.
 * words[i]: { text, glued: sonrakine bitişik mi, lessons: ders kimlikleri, places: yerlerin sıraları,
 *   parts: işaretlenen bölümler [{ start, end }] }; places[i]: { from, to: kelime sıraları, clip: ses adresi }.
 * Paketteki harf sayıları verininkiyle aynı değilse hiçbir yer işaretlenmez (`marked` yanlış):
 * yanlış harfi göstermektense susulur.
 */
export function openVerse(pack, key) {
  const units = pack?.verses?.[key];
  const info = data.verses[key];
  if (!units || !info || units.length !== info.letters.length) return null;
  const ranges = units.map((u) => letterRanges(u.trimEnd()));
  const marked = ranges.every((r, i) => r.length === info.letters[i]);
  const places = marked
    ? info.places.map(([, from, first, to, last]) => ({ from, to, first, last, clip: from === to ? `${key}:${from}` : `${key}:${from}-${to}` }))
    : [];
  const words = units.map((unit, i) => {
    const w = i + 1;
    const own = places.flatMap((p, n) => (p.from <= w && w <= p.to ? [n] : []));
    const parts = own
      .map((n) => {
        const { from, to, first, last } = places[n];
        return { start: ranges[i][from === w ? first : 0][0], end: ranges[i][to === w ? last : ranges[i].length - 1][1] };
      })
      .sort((a, b) => a.start - b.start || a.end - b.end);
    // Örtüşen ve bitişik yerler ekranda tek işarettir.
    const merged = [];
    for (const p of parts) {
      if (merged.length && p.start <= merged.at(-1).end) merged.at(-1).end = Math.max(merged.at(-1).end, p.end);
      else merged.push({ ...p });
    }
    return { text: unit.trimEnd(), glued: w < units.length && !/\s$/.test(unit), lessons: info.lessons[i], places: own, parts: merged };
  });
  return { marked, places, words };
}

/** Durak işareti taşıyan kelimede durmak ya da geçmek kendi dersinde anlatılır; ekran burada yön vermez. */
export const hasPause = (text) => [...text].some((c) => PAUSES.includes(c));

const STOPS = {
  cezim: "son harf cezimli okunur",
  ustun: "sondaki iki üstün, tek üstün gibi okunur",
  he: "yuvarlak te, cezimli he gibi okunur",
  aynen: "yazıldığı gibi durulur",
  harekesiz: "son harf harekesi okunmadan durulur",
};
/** Ayetin son kelimesinde durunca değişen okunuş (`kural-vakf`); kural söylemiyorsa null. */
export const stopNote = (text) => STOPS[stopSound(text)] ?? null;

/**
 * Ayetin kâri kaydı: { url, reciter, words, closed, stops }.
 * words[i]: { start, end } (ms) ya da takip edilmeyen kelimede null; closed: takip edilmeyen kelime sayısı;
 * stops: kârinin ayet içinde ardından durduğu kelimeler. Seçili kâride kelime zamanı yoksa varsayılana geçilir.
 */
export async function verseVoice(key) {
  const [surah, number] = key.split(":").map(Number);
  const verse = (await loadVerses(surah)).find((v) => v.verse_number === number);
  const reciter = [getReciter(getPrefs().reciterId), getReciter(), ...RECITERS].find((r) => r.audio_base && verse.timings?.[r.id]);
  const off = voices.off[key]?.[reciter.id] ?? [];
  const words = getTimedWords(verse, reciter.id).map(({ start, end }, i) =>
    start === null || off.includes(i + 1) ? null : { start, end },
  );
  return {
    url: verseAudioUrl(reciter, surah, number), reciter: reciter.name, words,
    closed: words.filter((w) => !w).length, stops: voices.stops[key]?.[reciter.id] ?? [],
  };
}

/** Surede çalınabilen bütün dosyalar: ayetler ve kelime kesimleri (kesim başka kâriden gelebilir). */
export async function surahAudioUrls(surah) {
  const keys = Object.keys(data.verses).filter((key) => key.startsWith(`${surah}:`));
  const clips = await Promise.all(keys.flatMap((key) => {
    const { letters, places } = data.verses[key];
    const spans = places.filter(([, from, , to]) => from !== to).map(([, from, , to]) => `${key}:${from}-${to}`);
    return [verseVoice(key), verseClip(key), ...[...letters.map((_, i) => `${key}:${i + 1}`), ...spans].map(wordClip)];
  }));
  return [...new Set(clips.filter(Boolean).map((c) => c.url))];
}

/** Ayetin kendi kaydı ve hocaya gönderilişi bu kimlikle tutulur. */
export const verseItem = (key) => ({ id: `ayet-${key.replace(":", "-")}`, type: "ayet", key });
/** "ayet-112-1" → "112:1"; başka kimlikte null. */
export const verseOfId = (id) => /^ayet-(\d+)-(\d+)$/.exec(id)?.slice(1).join(":") ?? null;
