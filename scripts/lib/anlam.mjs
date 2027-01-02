/**
 * İlk surelerin anlam listesinin (src/data/anlam.json) denetimi.
 * Kabul koşulları: docs/ANLAM-VERISI.md. Saf işlev: dosya okumaz.
 */
export const SURAHS = [1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
// q, w, x Türk alfabesinde yoktur; İngilizceye düşen karşılığı da yakalar.
const TURKISH = /^[a-pr-vyzçğıöşüâîûA-PR-VYZÇĞİÖŞÜÂÎÛ' ,-]+$/;
const ENGLISH = /\b(?:the|and|of|who|they|them|is|are|you|lord|people)\b/i;
const STATES = ["uygun", "gizli"];
const PICKS = ["aynen", "seçildi", "kısaltıldı"];
const KINDS = ["köprü", "kaymış"];

const isText = (v) => typeof v === "string" && v.trim() !== "";

/** Büyük-küçük harf, şapka ve kesme işareti farkını yok sayar. */
export const plain = (text) =>
  text
    .toLocaleLowerCase("tr")
    .replace(/[’‘]/g, "'")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    .replace(/\s+/g, " ")
    .trim();

/** Karşılık alıntıda nasıl geçiyor: aynen, seçildi (tam sözcük), kısaltıldı (eki atılmış) ya da null. */
export function pickOf(meaning, quote) {
  const part = plain(meaning);
  const text = plain(quote);
  if (!part) return null;
  let best = null;
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
    if (at > 0 && /\p{L}/u.test(text[at - 1])) continue;
    const next = text[at + part.length];
    const pick = text === part ? 0 : next && /\p{L}/u.test(next) ? 2 : 1;
    if (best === null || pick < best) best = pick;
  }
  return best === null ? null : PICKS[best];
}

export const verseOf = (ref) => ref.split(":").slice(0, 2).join(":");

/** `kelime.json`'a göre 11 surenin bütün kelime adresleri: Map(adres → madde sırası). */
export function wordPlaces(kelime) {
  const places = new Map();
  for (const s of SURAHS) {
    for (let a = 1; kelime.verses[`${s}:${a}`]; a++) {
      kelime.verses[`${s}:${a}`].forEach((stem, i) => places.set(`${s}:${a}:${i + 1}`, stem));
    }
  }
  return places;
}

/** `mealText(ayet, mealKimliği)` → o mealin metni. Hata listesi döner; boşsa liste geçerlidir. */
export function checkMeanings(data, kelime, mealText) {
  if (data?.format !== 1) return ["format 1 olmalı"];
  const errors = [];
  if (ARABIC.test(JSON.stringify(data))) errors.push("dosya Arapça yazı içeriyor");
  const { sources, kelimeler, zamirler, ekler, kopru } = data;
  for (const [key, s] of Object.entries(sources)) {
    if (!["title", "where", "tur", "dil"].every((f) => isText(s[f]))) errors.push(`kaynak ${key}: eksik künye`);
  }

  const places = wordPlaces(kelime);
  const bound = new Map();
  const ids = new Set();
  const quotesOk = (r, fail) => {
    for (const q of r.kaynak) {
      if (!Object.hasOwn(sources, q.k)) fail(`bilinmeyen kaynak ${q.k}`);
      if (!isText(q.yer) || !isText(q.alinti)) fail("künyesi ya da alıntısı boş kaynak");
    }
  };
  const common = (r, fail) => {
    if (!isText(r.id) || ids.has(r.id)) fail("kimlik yok ya da iki kez kullanılmış");
    ids.add(r.id);
    if (!STATES.includes(r.durum)) fail(`durum ${r.durum}`);
    if (!Array.isArray(r.yer) || !r.yer.length) fail("adres yok");
    if (r.durum === "gizli") {
      if (r.karsilik !== null) fail("gizli kaydın karşılığı boş olmalı");
      if (!isText(r.neden)) fail("gizli ama nedeni yok");
    } else if (!isText(r.karsilik)) fail("karşılık boş");
    else if (!TURKISH.test(r.karsilik) || ENGLISH.test(r.karsilik)) fail(`Türkçe olmayan karşılık: ${r.karsilik}`);
    quotesOk(r, fail);
  };
  /** Karşılığın her parçası Türkçe bir kelime kaynağının alıntısında geçmeli. */
  const checkPick = (r, fail) => {
    const quotes = r.kaynak.filter((q) => sources[q.k]?.dil === "tr").map((q) => q.alinti);
    let worst = 0;
    for (const part of (r.karsilik ?? "").split(", ")) {
      const picks = quotes.map((q) => pickOf(part, q)).filter(Boolean).map((p) => PICKS.indexOf(p));
      if (!picks.length) fail(`"${part}" Türkçe kelime kaynağında geçmiyor`);
      else worst = Math.max(worst, Math.min(...picks));
    }
    return PICKS[worst];
  };

  for (const r of [...kelimeler, ...zamirler]) {
    const fail = (text) => errors.push(`${r.id ?? "?"}: ${text}`);
    common(r, fail);
    for (const id of r.ekDahil ?? []) {
      const affix = ekler.find((e) => e.id === id);
      if (!affix) fail(`bilinmeyen ek ${id}`);
      else if (!r.yer?.every((ref) => affix.yer.includes(ref))) fail(`${id} bu kelimede yok`);
    }
    if (!r.kaynak?.length) fail("kaynak yok");
    for (const ref of [...(r.yer ?? []), ...(r.birlikte ?? [])]) {
      if (!places.has(ref)) fail(`adres yok: ${ref}`);
    }
    for (const ref of r.yer ?? []) {
      if (bound.has(ref)) fail(`${ref} zaten ${bound.get(ref)} kaydına bağlı`);
      bound.set(ref, r.id);
      if (places.get(ref) !== r.madde) fail(`${ref} başka maddenin yeri (${places.get(ref)})`);
      for (const other of r.birlikte ?? []) {
        if (verseOf(other) !== verseOf(ref) || Math.abs(other.split(":")[2] - ref.split(":")[2]) !== 1) {
          fail(`${other}, ${ref} ile yan yana değil`);
        }
      }
    }
    for (const q of r.meal) {
      if (!(r.yer ?? []).some((ref) => verseOf(ref) === q.ayet)) fail(`${q.ayet} bu kaydın ayeti değil`);
      if (!isText(q.alinti) || !plain(mealText(q.ayet, q.m) ?? "").includes(plain(q.alinti))) {
        fail(`${q.ayet} ${q.m} mealinde geçmiyor: ${q.alinti}`);
      }
    }
    if (r.durum !== "uygun") continue;
    if (new Set(r.kaynak.map((q) => q.k)).size < 2) fail("iki bağımsız kaynak yok");
    const pick = checkPick(r, fail);
    if (r.secim !== pick) fail(`secim "${pick}" olmalı`);
    for (const verse of new Set(r.yer.map(verseOf))) {
      if (new Set(r.meal.filter((q) => q.ayet === verse).map((q) => q.m)).size < 2) fail(`${verse} için iki meal yok`);
    }
  }
  for (const ref of places.keys()) if (!bound.has(ref)) errors.push(`bağlantısız yer: ${ref}`);

  const listed = new Set(kelimeler.map((r) => r.madde));
  for (const stem of places.values()) {
    const isEntry = Boolean(kelime.stems[stem][0]);
    if (isEntry && !listed.has(stem)) errors.push(`madde listede yok: ${stem}`);
    if (!isEntry && listed.has(stem)) errors.push(`zamir kelime listesinde: ${stem}`);
  }

  for (const r of ekler) {
    const fail = (text) => errors.push(`${r.id ?? "?"}: ${text}`);
    common(r, fail);
    for (const ref of r.yer ?? []) if (!places.has(ref)) fail(`adres yok: ${ref}`);
    if (r.durum === "uygun") {
      if (new Set(r.kaynak.map((q) => q.k)).size < 2) fail("iki bağımsız kaynak yok");
      checkPick(r, fail);
    }
  }

  const open = new Map(kelimeler.filter((r) => r.durum === "uygun").map((r) => [r.id, r.madde]));
  for (const r of kopru) {
    const fail = (text) => errors.push(`köprü ${r.madde} ${r.turkce}: ${text}`);
    if (!r.kayit?.length) fail("kayda bağlı değil");
    for (const id of r.kayit ?? []) if (open.get(id) !== r.madde) fail(`${id} bu maddenin uygun kaydı değil`);
    if (!isText(r.turkce) || !TURKISH.test(r.turkce)) fail("Türkçe kelime yok");
    if (!KINDS.includes(r.tur)) fail(`tür ${r.tur}`);
    if (r.tur === "kaymış" && !isText(r.not)) fail("anlam kayması açıklanmamış");
    if (!r.kaynak?.length) fail("kaynak yok");
    quotesOk(r, fail);
  }
  return errors;
}

/** Madde sayıları: tamamı uygun, bir kısmı uygun, tamamı gizli. */
export function summarize(data) {
  const byStem = Map.groupBy(data.kelimeler, (r) => r.madde);
  const count = { madde: byStem.size, uygun: 0, kismen: 0, gizli: 0, uygunYer: 0 };
  for (const list of byStem.values()) {
    const open = list.filter((r) => r.durum === "uygun").length;
    count[open === list.length ? "uygun" : open ? "kismen" : "gizli"]++;
  }
  for (const r of data.kelimeler) if (r.durum === "uygun") count.uygunYer += r.yer.length;
  return count;
}
