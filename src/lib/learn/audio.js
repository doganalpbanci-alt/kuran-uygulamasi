import { loadVerses } from "../dataStore";
import { getPrefs } from "../prefs";
import { RECITERS, getReciter, verseAudioUrl } from "../recitation";
import { wordAudio } from "../words";
import checked from "../../data/kelime-ses.json";
import { parseRef } from "./content.js";
import { introExamples, refOf } from "./rules.js";

/**
 * Derste çalınan sesler; yalnızca kâri kaydı. Seçili kâride kelimenin zamanı
 * yoksa ya da kesimi şüpheliyse (scripts/check-word-audio.mjs) güvenilir
 * kesimi olan ilk kâriye geçilir; hangi kâri olduğu ekranda yazar.
 */
const candidates = () => [...new Set([getReciter(getPrefs().reciterId), getReciter(), ...RECITERS])];

const findVerse = async (surah, number) =>
  (await loadVerses(surah)).find((v) => v.verse_number === number);

/** "sure:ayet:kelime" için { url, start, end, reciter }; güvenilir kesim yoksa null. */
export async function wordClip(ref) {
  const { surah, verse: number, word } = parseRef(ref);
  const verse = await findVerse(surah, number);
  if (!verse) return null;
  const doubtful = checked.doubtful[ref];
  if (!doubtful) return null; // Kesimleri denetlenmemiş kelime çalınmaz.
  for (const reciter of candidates()) {
    if (doubtful.includes(reciter.id)) continue;
    const clip = wordAudio(reciter, surah, verse, word - 1);
    if (clip) return { ...clip, reciter: reciter.name };
  }
  return null;
}

/** "sure:ayet" için ayetin tamamı: { url, reciter }. */
export async function verseClip(key) {
  const [surah, number] = key.split(":").map(Number);
  const reciter = candidates().find((r) => r.audio_base);
  return { url: verseAudioUrl(reciter, surah, number), reciter: reciter.name };
}

/** Dersin bütün ses dosyaları, önceden indirmek için. */
export async function lessonAudioUrls(open, steps) {
  const clips = await Promise.all(
    steps.flatMap((s) => {
      if (s.k === "dinle") return [verseClip(s.v)];
      const item = open.get(s.i);
      if (item.text) return [];
      return (s.k === "tanit" ? introExamples(item) : [refOf(item, s)]).map(wordClip);
    }),
  );
  return [...new Set(clips.filter(Boolean).map((c) => c.url))];
}
