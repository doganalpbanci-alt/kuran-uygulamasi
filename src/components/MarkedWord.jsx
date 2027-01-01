import { useLayoutEffect, useRef, useState } from "react";
import { Arabic } from "./LearnText";

const NAMES = ["hece-a", "hece-b"];
const canPaint = typeof Highlight !== "undefined" && Boolean(globalThis.CSS?.highlights);

/** Boyayı ekler; dönen işlev yalnızca bu kelimenin boyasını kaldırır. */
function paint(ranges) {
  for (const [name, range] of ranges) {
    if (!CSS.highlights.has(name)) CSS.highlights.set(name, new Highlight());
    CSS.highlights.get(name).add(range);
  }
  return () => ranges.forEach(([name, range]) => CSS.highlights.get(name).delete(range));
}

/**
 * Bölümleri renk ve alt çizgiyle gösterilen kelime. Metin tek parça kalır, harf
 * eklenmez ve birleşim değişmez. Bölümler örtüşebilir (şeddeli harf iki hecededir):
 * çizgiler iki sırada durur, ortak harfin altında ikisi birden görünür.
 * parts: [{ start, end }]; `alternate` ardışık bölümlere iki renk verir.
 */
export default function MarkedWord({ text, parts, alternate = false, className, label }) {
  const box = useRef(null);
  const [lines, setLines] = useState([]);
  const key = parts.map((p) => `${p.start}-${p.end}`).join();

  useLayoutEffect(() => {
    const node = box.current.querySelector("[lang]").firstChild;
    const rangeOf = (start, end) => {
      const range = new Range();
      range.setStart(node, start);
      range.setEnd(node, end);
      return range;
    };
    const tone = (i) => (alternate ? i % 2 : 1);
    // Ortak harf, kendi harekesini taşıdığı hecenin rengindedir.
    const clear = canPaint
      ? paint(parts.map((p, i) => [NAMES[tone(i)], rangeOf(p.start, alternate ? (parts[i + 1]?.start ?? p.end) : p.end)]))
      : () => {};
    const measure = () => {
      const outer = box.current?.getBoundingClientRect();
      if (!outer) return;
      setLines(
        parts.map((p, i) => {
          const r = rangeOf(p.start, p.end).getBoundingClientRect();
          return { left: r.left - outer.left, width: r.width, row: alternate ? i % 2 : 0, tone: tone(i) };
        }),
      );
    };
    measure();
    document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => {
      clear();
      window.removeEventListener("resize", measure);
    };
    // `parts` her çizimde yeni dizi olabilir; içeriği `key` ile izleniyor.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [text, key, alternate]);

  return (
    <span ref={box} data-parts={key} className="relative inline-block pb-3">
      <Arabic className={className} label={label}>{text}</Arabic>
      {lines.map((l, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute h-1 rounded-full"
          style={{ left: l.left + 1, width: Math.max(2, l.width - 2), bottom: l.row ? 0 : 6, background: `var(--${NAMES[l.tone]})` }}
        />
      ))}
    </span>
  );
}
