import { getPackage } from "./packages";
import { getPrefs } from "./prefs";

/**
 * Ayetlerin Arapça kelimelerini Türkiye yazımıyla değiştirir.
 *
 * Paketteki her ayet, zaman damgalarının kelimeleriyle bire bir eşleşen
 * parçalardan oluşur; bu yüzden kelime takibi aynen çalışır. Parçalar
 * boşluklarını kendi taşır: Türkiye yazımında bir kelime ikiye bölünebilir
 * ya da iki kelime bitişik yazılabilir.
 *
 * Bir ayet bile eşleşmezse bölümün tamamı Medine yazımında kalır; iki yazım
 * aynı ekranda karışmaz.
 */
export function withTurkishText(verses, surahNumber, pack) {
  const out = verses.map((v) => {
    // 0 numaralı ayet besmeledir; metni Fatiha 1:1 ile aynıdır.
    const key = v.verse_number === 0 ? "1:1" : `${surahNumber}:${v.verse_number}`;
    const units = pack.verses?.[key];
    return units?.length === v.arabic_words?.length
      ? { ...v, arabic_words: units, script: "tr" }
      : null;
  });
  return out.includes(null) ? verses : out;
}

/** Ayetleri seçili yazımla verir. Paket yoksa Medine yazımı döner. */
export async function applyScript(verses, surahNumber) {
  if (getPrefs().arabicScript !== "tr") return verses;
  const { data } = await getPackage("metin");
  return data ? withTurkishText(verses, surahNumber, data) : verses;
}
