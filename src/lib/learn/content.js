/**
 * Ders içeriği (src/data/mufredat.json): biçim denetimi ve metin kapısı.
 * Biçimin açıklaması: docs/OGRENME-MOTORU.md
 */
export const TYPES = ["harf", "hece", "kelime", "kural", "anlam"];
/** Metni Kur'an'dan gelen türler: metin paketi yoksa kullanılamaz. */
export const TEXT_TYPES = ["kelime", "kural", "anlam"];

const FIELDS = {
  harf: { required: ["text"], optional: ["mixes"] },
  hece: { required: ["text"], optional: ["mixes"] },
  kelime: { required: ["ref"], optional: [] },
  kural: { required: ["title", "body", "examples"], optional: ["marks", "contrast"] },
  anlam: { required: ["ref", "meaning"], optional: [] },
};
const COMMON = ["id", "type", "stage", "part", "needs", "source"];
const ARABIC = /\p{Script=Arabic}|[\u0610-\u061a\u064b-\u065f\u06d6-\u06ed]/u;
const REF = /^([1-9]\d{0,2}):([1-9]\d{0,2}):([1-9]\d{0,2})$/;

export const parseRef = (ref) => {
  const [surah, verse, word] = ref.split(":").map(Number);
  return { surah, verse, word };
};

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isList = (v, ok) => Array.isArray(v) && v.every(ok);

/** Biçim hatalarının listesi; boşsa içerik geçerlidir. */
export function validateContent(content) {
  const errors = [];
  if (content?.format !== 1) return ["format 1 olmalı"];
  const sources = content.sources ?? {};
  for (const [key, s] of Object.entries(sources)) {
    if (!isText(s?.title) || !isText(s?.where)) errors.push(`kaynak ${key}: title ve where zorunlu`);
  }
  if (!Array.isArray(content.items)) return [...errors, "items listesi yok"];

  const byId = new Map();
  const closedParts = new Set();
  let lastPart = null;
  for (const item of content.items) {
    const fail = (text) => errors.push(`${item?.id ?? "?"}: ${text}`);
    if (!isText(item?.id)) {
      fail("id yok");
      continue;
    }
    if (byId.has(item.id)) fail("id iki kez kullanılmış");
    byId.set(item.id, item);
    const fields = FIELDS[item.type];
    if (!fields) {
      fail(`bilinmeyen tür ${item.type}`);
      continue;
    }
    for (const f of [...COMMON, ...fields.required]) {
      if (item[f] === undefined) fail(`${f} yok`);
    }
    for (const f of Object.keys(item)) {
      if (![...COMMON, ...fields.required, ...fields.optional].includes(f)) {
        fail(`${f} alanı bu türde yok`);
      }
    }
    if (![1, 2, 3, 4].includes(item.stage)) fail("stage 1-4 olmalı");
    if (!isText(item.part)) fail("part metin olmalı");
    if (item.part !== lastPart) {
      if (closedParts.has(item.part)) fail(`${item.part} parçası bölünmüş`);
      closedParts.add(item.part);
      lastPart = item.part;
    }
    if (!isList(item.needs, isText)) fail("needs liste olmalı");
    if (!isList(item.source, (s) => Object.hasOwn(sources, s)) || !item.source.length) {
      fail("source, sources içindeki en az bir kaynağı göstermeli");
    } else if (item.type === "anlam" && new Set(item.source).size < 2) {
      fail("anlam en az iki kaynak ister");
    }

    if (item.type === "harf" && !/^\p{Script=Arabic}$/u.test(item.text)) {
      fail("text tek harf olmalı");
    }
    if (item.type === "hece" && !/^\p{L}\p{M}{1,3}$/u.test(item.text)) {
      fail("text bir harf ve harekesi olmalı");
    }
    // Kur'an kelimesi içerikte yazılmaz, adresle gösterilir.
    for (const f of ["title", "body", "meaning"]) {
      if (item[f] === undefined) continue;
      if (!isText(item[f])) fail(`${f} boş`);
      else if (ARABIC.test(item[f])) fail(`${f} Arapça metin içeremez, adres kullanılmalı`);
    }
    if ("ref" in item && !REF.test(item.ref)) fail("ref sure:ayet:kelime olmalı");
    if (item.type === "kural") {
      if (!isList(item.examples, (r) => REF.test(r)) || new Set(item.examples).size < 10) {
        fail("en az 10 farklı örnek adresi gerekir");
      }
      if (item.contrast && (!isList(item.contrast, (r) => REF.test(r)) || item.contrast.some((r) => item.examples?.includes(r)))) {
        fail("contrast, örneklerden farklı adresler olmalı");
      }
      if (item.marks && !isList(item.marks, (m) => /^[0-9A-F]{4}$/.test(m))) {
        fail("marks onaltılık kod listesi olmalı");
      }
    }
  }

  for (const item of byId.values()) {
    for (const [field, sameType] of [["needs", false], ["mixes", true]]) {
      for (const id of Array.isArray(item[field]) ? item[field] : []) {
        const other = byId.get(id);
        if (!other) errors.push(`${item.id}: ${field} içindeki ${id} yok`);
        else if (sameType && other.type !== item.type) errors.push(`${item.id}: ${id} başka türden`);
        else if (!sameType && other.stage > item.stage) {
          errors.push(`${item.id}: ön koşulu ${id} daha ileri basamakta`);
        }
      }
    }
  }

  // Ön koşul döngüsü: döngüdeki öge hiç açılamaz.
  const done = new Set();
  const path = [];
  const visit = (id) => {
    if (done.has(id) || !byId.has(id)) return;
    if (path.includes(id)) {
      errors.push(`ön koşul döngüsü: ${[...path.slice(path.indexOf(id)), id].join(" → ")}`);
      return;
    }
    path.push(id);
    for (const n of Array.isArray(byId.get(id).needs) ? byId.get(id).needs : []) visit(n);
    path.pop();
    done.add(id);
  };
  for (const id of byId.keys()) visit(id);
  return errors;
}

/** Öğretilen işaretler: ögenin kendisi ve bütün ön koşulları. */
function taughtChars(byId, item, seen = new Set()) {
  const chars = new Set();
  const add = (it) => {
    if (!it || seen.has(it.id)) return;
    seen.add(it.id);
    for (const c of it.text ?? "") chars.add(c);
    for (const m of it.marks ?? []) chars.add(String.fromCodePoint(parseInt(m, 16)));
    for (const n of it.needs) add(byId.get(n));
  };
  add(item);
  return chars;
}

/**
 * Adresteki kelimenin onaylı paketteki metni; yoksa null. Türkiye yazımında
 * bitişik yazılan ya da bölünen kelime tek başına doğru gösterilemeyeceği
 * için o da null döner.
 */
export function wordText(pack, ref) {
  const { surah, verse, word } = parseRef(ref);
  const units = pack?.verses?.[`${surah}:${verse}`];
  const unit = units?.[word - 1];
  if (!unit) return null;
  const startsWord = word === 1 || /\s$/.test(units[word - 2]);
  const endsWord = word === units.length || /\s$/.test(unit);
  const text = unit.trim();
  return startsWord && endsWord && text && !/\s/.test(text) ? text : null;
}

/**
 * İçeriği yüklü paketle eşleştirir. `usable(id)`: öge derste sorulabilir mi?
 * Adresindeki kelime, öğretilmemiş tek bir işaret bile taşıyorsa öge gizlenir.
 */
export function openContent(content, pack = null) {
  const byId = new Map(content.items.map((it) => [it.id, it]));
  const passed = new Set();
  for (const item of content.items) {
    if (!TEXT_TYPES.includes(item.type)) {
      passed.add(item.id);
      continue;
    }
    if (!pack) continue;
    const taught = taughtChars(byId, item);
    const ok = [item.examples ?? item.ref, item.contrast ?? []].flat().every((ref) => {
      const text = wordText(pack, ref);
      return text && [...text].every((c) => taught.has(c));
    });
    if (ok) passed.add(item.id);
  }
  // Ön koşulu gizli olan öge hiç açılamaz; o da gizli sayılır ki basamağı kilitlemesin.
  const memo = new Map();
  const usable = (id) => {
    if (!memo.has(id)) memo.set(id, passed.has(id) && byId.get(id).needs.every(usable));
    return memo.get(id);
  };
  const shown = new Set(content.items.filter((it) => usable(it.id)).map((it) => it.id));
  return {
    items: content.items,
    get: (id) => byId.get(id),
    maxStage: Math.max(...content.items.map((it) => it.stage)),
    hasText: Boolean(pack),
    pack,
    usable: (id) => shown.has(id),
    rejected: pack ? content.items.filter((it) => !shown.has(it.id)).map((it) => it.id) : [],
  };
}

const JOIN = "\u200d"; // Görünmez birleştirici: yazı tipi harfi bitişik çizer.
export const POSITIONS = ["basta", "ortada", "sonda"];

/** Harfin ya da hecenin kelime içindeki görünüşü. */
export const shapeAt = (text, position) =>
  (position === "basta" ? "" : JOIN) + text + (position === "sonda" ? "" : JOIN);

// Yalnızca kendinden önceki harfe bağlanan harfler (Unicode ArabicShaping.txt,
// Joining_Type=R). Kelime başındaki hâlleri yalın hâlleriyle aynıdır.
const JOINS_BACK_ONLY = /^[\u0627\u062f\u0630\u0631\u0632\u0648]/;

/**
 * Görsel soruda gösterilen biçim. Sorulan konumdaki biçim yalın hâlle aynıysa
 * bağlı hâl gösterilir; yoksa soru, aynı resmi bulmaya dönerdi.
 */
export const promptShape = (text, position) =>
  position === "basta" && JOINS_BACK_ONLY.test(text)
    ? { text: shapeAt(text, "sonda"), joined: true }
    : { text, joined: false };
