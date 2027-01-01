import { loadVerses } from "../dataStore";
import { getPrefs } from "../prefs";
import { RECITERS, getReciter, verseAudioUrl } from "../recitation";
import { wordAudio } from "../words";
import checked from "../../data/kelime-ses.json";
import { parseRef } from "./content.js";
import { introExamples, refOf, spanOf } from "./rules.js";

/**
 * Derste çalınan sesler; yalnızca kâri kaydı. Seçili kâride kelimenin zamanı
 * yoksa ya da kesimi şüpheliyse (scripts/check-word-audio.mjs) güvenilir
 * kesimi olan ilk kâriye geçilir; hangi kâri olduğu ekranda yazar.
 */
const candidates = () => [...new Set([getReciter(getPrefs().reciterId), getReciter(), ...RECITERS])];

const findVerse = async (surah, number) =>
  (await loadVerses(surah)).find((v) => v.verse_number === number);

/** "sure:ayet:kelime" ya da komşu kelimelerle "sure:ayet:k-m" için { url, start, end, reciter }; güvenilir kesim yoksa null. */
export async function wordClip(ref) {
  const { surah, verse: number } = parseRef(ref);
  const [first, last = first] = ref.split(":")[2].split("-").map(Number);
  const verse = await findVerse(surah, number);
  if (!verse) return null;
  const doubtful = checked.doubtful[ref];
  if (!doubtful) return null; // Kesimleri denetlenmemiş kelime çalınmaz.
  for (const reciter of candidates()) {
    if (doubtful.includes(reciter.id)) continue;
    const from = wordAudio(reciter, surah, verse, first - 1);
    const to = wordAudio(reciter, surah, verse, last - 1);
    if (from && to) return { ...from, end: to.end, reciter: reciter.name };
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
      return (s.k === "tanit" ? introExamples(item) : [refOf(item, s)]).map(
        async (ref) => (await wordClip(spanOf(item, ref, open.pack)?.clip ?? ref)) ?? verseClip(ref.replace(/:\d+$/, "")),
      );
    }),
  );
  return [...new Set(clips.filter(Boolean).map((c) => c.url))];
}
