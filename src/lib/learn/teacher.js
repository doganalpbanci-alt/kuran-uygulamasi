/**
 * Hoca kaydını harf ve hecelere bölme. Dosya saf hesaptır: tarayıcıya, saate
 * ve depolamaya dokunmaz. Yöntem ve gerekçesi: docs/OGRENME-MOTORU.md
 *
 * Kaydın düzeni docs/hoca/okuma-listesi.pdf'tir: 28 satır, her satırda numara,
 * harfin adı, üstün, esre, ötre. Sıra buradaki listeyle aynıdır (26 vav, 27 he).
 */
const ROW_LETTERS = [
  "0627", "0628", "062A", "062B", "062C", "062D", "062E", "062F", "0630", "0631",
  "0632", "0633", "0634", "0635", "0636", "0637", "0638", "0639", "063A", "0641",
  "0642", "0643", "0644", "0645", "0646", "0648", "0647", "06CC",
];
export const ROW_COUNT = ROW_LETTERS.length;
export const ROW_NUMBERS = ROW_LETTERS.map((_, i) => i + 1);
/** Numara dışında satırdaki dört sesin öge kimliği: ad, üstün, esre, ötre. */
export const rowItems = (row) => {
  const code = ROW_LETTERS[row - 1];
  return [`harf-${code}`, `hece-${code}-064E`, `hece-${code}-0650`, `hece-${code}-064F`];
};
const PER_ROW = 5;

const FRAME = 10; // ms
// Bir sözün içindeki duraklama ("yirmi … yedi") iki ses sayılmaz.
const BRIDGE = { min: 300, max: 500, share: 0.3 };
const MIN_SOUND = 50; // daha kısası tıkırtıdır
// Aralık, kaydın ortanca aralığına göre bu sınırların dışındaysa satırdan emin olunmaz:
// araya giren gürültü aralığı böler, atlanan ses aralığı ikiye katlar.
const GAP_RANGE = [0.5, 1.8];
// Satırlar arasındaki sessizlik, satır içindekinden belirgin uzun mu?
const ROW_GAP_RATIO = 1.3;
// Sesin uzunluğu, kendi türünün ortancasına göre: numara, ad, hece.
const LENGTH_RANGE = { number: [0.4, 1.6], name: [0.5, 2], hece: [0.4, 1.9] };
// Tek parçanın içinde bundan uzun duraklama varsa iki ses bitişik okunmuş
// olabilir ("yedi-cim", düzeltilen yanlış hece). İki sözlü numaralar ayrıdır.
const MAX_PAUSE = { number: 120, compound: 300, name: 60, hece: 30 };
const isCompound = (row) => row > 10 && row !== 20;

const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/** Her 10 ms'nin ses düzeyi (dB). Uğultu, yüksek geçiren süzgeçle azaltılır. */
function levels(samples, rate) {
  const size = Math.round((rate * FRAME) / 1000);
  const out = new Float32Array(Math.floor(samples.length / size));
  const keep = Math.exp((-2 * Math.PI * 100) / rate);
  let last = 0;
  let high = 0;
  for (let f = 0; f < out.length; f++) {
    let sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) {
      high = keep * (high + samples[i] - last);
      last = samples[i];
      sum += high * high;
    }
    out[f] = 10 * Math.log10(sum / size + 1e-10);
  }
  return out;
}

/** Yakın sesleri birleştirir; üçüncü sayı içteki en uzun duraklamadır. */
const join = (sounds, bridge) => {
  const out = [];
  for (const [s, e, pause = 0] of sounds) {
    const previous = out.at(-1);
    if (previous && s - previous[1] < bridge) {
      // Kısacık kırıntı ayrı ses değildir; duraklama sayılmaz.
      const real = Math.min(previous[1] - previous[0], e - s) >= MIN_SOUND;
      previous[2] = Math.max(previous[2], pause, real ? s - previous[1] : 0);
      previous[1] = e;
    } else out.push([s, e, pause]);
  }
  return out;
};
const plainGaps = (sounds) => sounds.slice(1).map(([s], i) => s - sounds[i][1]);

/**
 * Ardışık seslerin arasındaki sessizlikler. Kullanıcının yok saydığı ses
 * (`dropped`) aralığı uzatmış gibi görünmesin: orada, gürültünün iki yanından
 * ya da kalanından olağana en yakın olanı alınır.
 */
function gapsOf(sounds, dropped = []) {
  const gaps = plainGaps(sounds);
  const inside = gaps.map((_, i) => dropped.filter(([s]) => s >= sounds[i][1] && s < sounds[i + 1][0]));
  const usual = median(gaps.filter((_, i) => !inside[i].length));
  return gaps.map((gap, i) => {
    if (!inside[i].length) return gap;
    const noise = inside[i].reduce((sum, [s, e]) => sum + e - s, 0);
    const parts = plainGaps([sounds[i], ...inside[i], sounds[i + 1]]);
    return [gap - noise, ...parts].sort((a, b) => Math.abs(a - usual) - Math.abs(b - usual))[0];
  });
}

/**
 * Kayıttaki sesler: [[başlangıç, bitiş, içteki en uzun duraklama], …] (ms). Ses ile sessizlik
 * ayrılamıyorsa (gürültülü ya da boş kayıt) boş liste döner.
 */
export function findSounds(samples, rate) {
  const level = levels(samples, rate);
  const sorted = Float32Array.from(level).sort();
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? -100;
  const loud = at(0.97);
  const floor = Math.max(at(0.15), loud - 60);
  if (loud < -65 || loud - floor < 15) return [];
  const start = Math.max(floor + 10, loud - 32);
  const keep = Math.max(floor + 6, loud - 40);

  const found = [];
  for (let f = 0; f < level.length; f++) {
    if (level[f] < start) continue;
    let from = f;
    while (from > 0 && level[from - 1] >= keep) from--;
    while (f + 1 < level.length && level[f + 1] >= keep) f++;
    found.push([from * FRAME, (f + 1) * FRAME]);
  }
  // Tıkırtı birleştirmeden önce atılır; yoksa iki sese köprü olurdu.
  const clear = join(found, 60).filter(([s, e]) => e - s >= MIN_SOUND);
  const rough = join(clear, BRIDGE.min);
  const bridge = Math.min(BRIDGE.max, Math.max(BRIDGE.min, BRIDGE.share * median(plainGaps(rough))));
  return join(clear, bridge);
}

/**
 * Satır başlangıçlarını bulur: { [satır]: ses sırası }. Yalnızca bütün kayıt
 * birbirini tutuyorsa satır verilir; tutmuyorsa boş döner ve başlangıcı
 * kullanıcı gösterir. Bir satırdaki eksik ses sonraki satırları kaydırdığı
 * için yarım kesinlik burada yanlış eşleşme demektir.
 */
export function findStarts(sounds, dropped = []) {
  const gaps = gapsOf(sounds, dropped);
  const sorted = [...gaps].sort((a, b) => b - a);

  // 1. Satır araları belirgin uzunsa satırlar onlardan okunur.
  const rows = ROW_COUNT - 1;
  if (sorted.length > rows && sorted[rows - 1] >= sorted[rows] * ROW_GAP_RATIO) {
    const first = [0];
    gaps.forEach((g, i) => g >= sorted[rows - 1] && first.push(i + 1));
    const sizes = first.map((k, i) => (first[i + 1] ?? sounds.length) - k);
    const odd = sizes.map((n) => n !== PER_ROW);
    const clear =
      sizes.every((n) => n >= PER_ROW - 2 && n <= PER_ROW + 2) &&
      // Uzun duraklamayla ikiye bölünmüş satır yan yana iki bozuk küme verir.
      odd.every((bad, i) => !(bad && odd[i + 1]));
    if (clear) return Object.fromEntries(first.map((k, i) => [i + 1, k]));
  }

  // 2. Aralar eşitse tek dayanak sayıdır: tam 140 ses ve düzgün aralıklar.
  if (sounds.length !== ROW_COUNT * PER_ROW) return {};
  const usual = median(gaps);
  const regular = gaps.every(
    (g, i) => g >= usual * GAP_RANGE[0] && ((i + 1) % PER_ROW === 0 || g <= usual * GAP_RANGE[1]),
  );
  return regular ? Object.fromEntries(ROW_NUMBERS.map((n, i) => [n, i * PER_ROW])) : {};
}

/**
 * Kayıttaki satırların durumu: { [satır]: { at, next, state } }.
 *   at    — beş sesin [başlangıç, bitiş] listesi
 *   next  — ardından gelen ses (sonraki satırın numarası); son satırda null
 *   state — "aday": beş ses kesin bulundu, onay bekler
 *           "oneri": yeri, kullanıcının gösterdiği önceki satırdan sayıldı; onay bekler
 *           "eksik": beş ses yok ya da emin olunamadı; `at` doluysa önce tek tek dinlenmeli
 *   suspect — seslerden biri bitişik okunmuş iki ses olabilir; bunu kullanıcı
 *           ayırt edemez, satırı yalnızca hoca onaylayabilir
 *   first — satırın başladığı ses sırası; bilinmiyorsa null
 * `starts` başlangıcı bilinen satırlar, `checked` beş sesi tek tek dinlenmiş satırlardır.
 * `only`: dosya tek satır içindir; içinde tam beş ses olmalıdır.
 */
export function readRows({ sounds, starts, dropped = [], checked = [], only = null }) {
  const gaps = gapsOf(sounds, dropped);
  const usual = median(gaps);
  const rows = {};
  const anchors = Object.keys(starts).map(Number).sort((a, b) => a - b);
  for (const row of only ? [only] : ROW_NUMBERS) {
    const anchor = only ?? anchors.filter((n) => n <= row).at(-1);
    const after = anchors.find((n) => n > row);
    const first = only ? 0 : anchor === undefined ? null : starts[anchor] + (row - anchor) * PER_ROW;
    const end = first === null ? null : first + PER_ROW;
    const missing = { at: null, next: null, state: "eksik", first };
    rows[row] = missing;
    if (first === null || end > sounds.length) continue;
    // Bilinen bir sonraki başlangıç aradaki satırlarla tutmuyorsa hangisinin bozuk olduğu bilinmez.
    if (after !== undefined && starts[after] - end !== (after - row - 1) * PER_ROW) continue;
    if ((only || row === ROW_COUNT) && end !== sounds.length) continue;
    if (!only && row !== ROW_COUNT && end === sounds.length) continue;
    rows[row] = {
      at: sounds.slice(first, end).map(([s, e]) => [s, e]),
      next: sounds[end]?.slice(0, 2) ?? null,
      state: anchor === row ? "aday" : "oneri",
      first,
    };
  }
  // Aykırı aralık ya da içinde iki ses olabilecek parça varsa satır kesin değildir.
  // Aralığı kullanıcı dinleyip kabul edebilir (`checked`), kuşkulu parçayı edemez.
  const length = ([s, e]) => e - s;
  const kindOf = (row, c) => (c > 1 ? "hece" : c ? "name" : isCompound(row) ? "compound" : "number");
  // Türün olağan uzunluğu yeri kesin satırlardan ölçülür. Onlar azsa sütunlar kaymış
  // olabilir; o zaman bütün seslerden: beş sesin üçü hecedir ve en kısaları onlardır.
  const certain = Object.entries(rows).filter(([, r]) => r.state === "aday");
  const sorted = sounds.map(length).sort((a, b) => a - b);
  const share = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  const usualLength = (kind) => {
    if (only || certain.length < 10) return share(kind === "hece" ? 0.3 : 0.8);
    return median(certain.flatMap(([row, r]) => r.at.filter((_, c) => kindOf(Number(row), c) === kind).map(length)));
  };
  const lengths = Object.fromEntries(Object.keys(MAX_PAUSE).map((kind) => [kind, usualLength(kind)]));
  for (const [row, r] of Object.entries(rows)) {
    if (!r.at) continue;
    r.suspect = r.at.some((x, c) => {
      const kind = kindOf(Number(row), c);
      const [low, high] = LENGTH_RANGE[kind === "compound" ? "number" : kind];
      const pause = sounds[r.first + c][2] ?? 0;
      return pause > MAX_PAUSE[kind] || length(x) < lengths[kind] * low || length(x) > lengths[kind] * high;
    });
    // Yeri sayılarak bulunan satırda kuşkulu parça, çoğunlukla kaymanın işaretidir.
    if (r.suspect && r.state === "oneri") {
      rows[row] = { at: null, next: null, state: "eksik", first: r.first };
      continue;
    }
    if (r.suspect) r.state = "eksik";
    if (checked.includes(Number(row))) continue;
    const inside = gaps.slice(r.first, r.first + PER_ROW - 1);
    const outside = [gaps[r.first - 1], gaps[r.first + PER_ROW - 1]].filter((g) => g !== undefined);
    const sure =
      inside.every((g) => g >= usual * GAP_RANGE[0] && g <= usual * GAP_RANGE[1]) &&
      outside.every((g) => g >= usual * GAP_RANGE[0]);
    if (!sure) r.state = "eksik";
  }
  return rows;
}

/**
 * Ses listesi düzeltildiğinde satır başlangıçları aynı seste kalır. Hiç
 * başlangıç yoksa düzeltilmiş liste baştan denenir.
 */
function withSounds(file, sounds) {
  const index = (ms) => sounds.findIndex(([s]) => s === ms);
  const starts = {};
  for (const [row, k] of Object.entries(file.starts)) {
    const moved = index(file.sounds[k][0]);
    if (moved >= 0) starts[row] = moved;
  }
  const dropped = file.dropped ?? [];
  return {
    ...file,
    sounds,
    checked: [],
    starts: Object.keys(starts).length || file.only ? starts : findStarts(sounds, dropped),
  };
}

/** Elle düzeltmeler; her biri yeni dosya kaydı döner. `k` ses sırasıdır. */
export const edits = {
  /** Bu ses satırın numarasıdır. Çelişen eski başlangıçlar silinir. */
  start: (file, k, row) => {
    const starts = Object.fromEntries(
      Object.entries(file.starts).filter(([r, i]) => (Number(r) < row ? i < k : Number(r) > row && i > k)),
    );
    return { ...file, starts: { ...starts, [row]: k }, checked: [] };
  },
  drop: (file, k) =>
    withSounds(
      { ...file, dropped: [...(file.dropped ?? []), file.sounds[k].slice(0, 2)].sort((a, b) => a[0] - b[0]) },
      file.sounds.filter((_, i) => i !== k),
    ),
  joinNext: (file, k) =>
    k + 1 >= file.sounds.length
      ? file
      : withSounds(file, file.sounds.toSpliced(k, 2, [file.sounds[k][0], file.sounds[k + 1][1], file.sounds[k + 1][0] - file.sounds[k][1]])),
  /** Sesi `ms` noktasından ikiye ayırır. */
  split: (file, k, ms) => {
    const [s, e] = file.sounds[k];
    return ms <= s + MIN_SOUND || ms >= e - MIN_SOUND
      ? file
      : withSounds(file, file.sounds.toSpliced(k, 1, [s, ms, 0], [ms, e, 0]));
  },
  /** Sesin başını ya da sonunu kaydırır; komşu sese taşamaz. */
  move: (file, k, side, by) => {
    const next = [...file.sounds[k]];
    const low = side === 0 ? (file.sounds[k - 1]?.[1] ?? 0) : next[0] + MIN_SOUND;
    const high = side === 0 ? next[1] - MIN_SOUND : (file.sounds[k + 1]?.[0] ?? file.ms);
    next[side] = Math.min(high, Math.max(low, next[side] + by));
    return { ...file, sounds: file.sounds.with(k, next) };
  },
  check: (file, row) => ({ ...file, checked: [...new Set([...file.checked, row])] }),
};

/** En sessiz nokta: birleşmiş iki sesin ayrılacağı yer (ms). */
export function quietestPoint(samples, rate, [s, e]) {
  const level = levels(samples.subarray((s * rate) / 1000, (e * rate) / 1000), rate);
  const edge = Math.max(1, Math.floor(level.length * 0.2));
  let best = edge;
  for (let f = edge; f < level.length - edge; f++) if (level[f] < level[best]) best = f;
  return s + best * FRAME;
}

const PAD = [60, 120];

/** Sesin dosyadan kesilecek aralığı: uçlarda küçük pay, komşu sese taşmadan. */
export function cutRange(sounds, [s, e], total) {
  const before = Math.max(0, ...sounds.filter((x) => x[1] <= s).map((x) => x[1]));
  const after = Math.min(total, ...sounds.filter((x) => x[0] >= e).map((x) => x[0]));
  return [Math.max(before, s - PAD[0]), Math.min(after, e + PAD[1])];
}

/** Tek kanallı 16 bit WAV. */
export function toWav(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  }
  return buffer;
}

/** Parçaları aralarına sessizlik koyarak birleştirir: [{ samples, pause (ms) }]. */
export function joinParts(parts, rate) {
  const silence = (ms) => Math.round((ms * rate) / 1000);
  const out = new Float32Array(parts.reduce((n, p) => n + p.samples.length + silence(p.pause), 0));
  let at = 0;
  for (const { samples, pause } of parts) {
    out.set(samples, at);
    at += samples.length + silence(pause);
  }
  return out;
}

/** toWav'ın yazdığı dosyanın örnekleri. */
export const wavSamples = (wav) => Float32Array.from(new Int16Array(wav, 44), (x) => x / 0x7fff);

/** `[başlangıç, bitiş]` (ms) aralığını WAV olarak keser; uçlar 5 ms'de açılıp kapanır. */
export function cutWav(samples, rate, [from, to]) {
  const part = samples.slice((from * rate) / 1000, (to * rate) / 1000);
  const fade = Math.min(Math.round(rate * 0.005), part.length >> 1);
  for (let i = 0; i < fade; i++) {
    part[i] *= i / fade;
    part[part.length - 1 - i] *= i / fade;
  }
  return toWav(part, rate);
}
