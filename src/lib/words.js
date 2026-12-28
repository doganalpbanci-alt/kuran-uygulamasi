import { getTimedWords, verseAudioUrl } from "./recitation";

/**
 * Kelimenin temel biçimi, kökü ve sıklığı (src/data/kelime.json, Quranic
 * Arabic Corpus, GPLv3). Dizin, arabic_words ve zaman damgalarıyla aynıdır.
 * Birden çok gövdesi olan kelimeler (مِمَّا = مِن + ما) birden çok kayıt verir.
 */
export function wordStems(kelime, surahNumber, verseNumber, index) {
  const ids = kelime.verses[`${surahNumber}:${verseNumber}`]?.[index];
  return [ids ?? []].flat().map((id) => {
    const [lemma, root, count, tag = null] = kelime.stems[id];
    return { lemma, root, count, tag };
  });
}

/**
 * Kelimenin kârinin kendi ayet kaydındaki yeri: { url, start, end } (ms).
 * Bu kâride o kelimenin zamanı yoksa null.
 */
export function wordAudio(reciter, surahNumber, verse, index) {
  const word = getTimedWords(verse, reciter.id)[index];
  if (word?.start == null) return null;
  return {
    url: verseAudioUrl(reciter, surahNumber, verse.verse_number),
    start: word.start,
    end: word.end,
  };
}
