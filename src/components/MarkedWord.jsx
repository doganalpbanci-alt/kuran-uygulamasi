import { useLayoutEffect, useRef, useState } from "react";
import { paintRoom } from "../lib/learn/rules";

const TONES = ["var(--hece-a)", "var(--hece-b)"];

/** Yatay aralıklardan keskin geçişli boya; aralık dışı yazı renginde kalır. */
function gradient(areas) {
  const stops = [];
  let x = 0;
  for (const { left, right, color } of [...areas].sort((a, b) => a.left - b.left)) {
    if (left > x) stops.push(`var(--yazi) ${x}px ${left}px`);
    stops.push(`${color} ${left}px ${right}px`);
    x = right;
  }
  stops.push(`var(--yazi) ${x}px`);
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

/**
 * Bölümleri renk ve alt çizgiyle gösterilen kelime. Kelime tek parça metin olarak
 * kalır ve renk yazının içinden geçirilir: harf eklenmez, birleşim ve biçim değişmez.
 * Bölümler örtüşebilir (şeddeli harf iki hecededir): çizgiler iki sırada durur, ortak
 * harfin altında ikisi birden görünür.
 * parts: [{ start, end, paint? }] (`paint`: renk çizgiden sonra başlıyorsa yeri); `syllables` ardışık bölümlere iki renk verir.
 */
export default function MarkedWord({ text, parts, syllables = false, className }) {
  const word = useRef(null);
  const [drawn, setDrawn] = useState(null); // { image, lines }
  const room = paintRoom(text);
  const key = parts.map((p) => `${p.start}-${p.end}`).join();

  useLayoutEffect(() => {
    const measure = () => {
      if (!word.current) return;
      const outer = word.current.getBoundingClientRect();
      const areaOf = (start, end) => {
        const range = new Range();
        range.setStart(word.current.firstChild, start);
        range.setEnd(word.current.firstChild, end);
        const r = range.getBoundingClientRect();
        return { left: r.left - outer.left, right: r.right - outer.left };
      };
      const tone = (i) => (syllables ? i % 2 : 1);
      setDrawn({
        // Ortak harf, harekesini taşıdığı hecenin rengindedir.
        image: gradient(
          parts.map((p, i) => ({
            ...areaOf(p.paint ?? p.start, syllables ? (parts[i + 1]?.paint ?? parts[i + 1]?.start ?? p.end) : p.end),
            color: TONES[tone(i)],
          })),
        ),
        lines: parts.map((p, i) => ({ ...areaOf(p.start, p.end), color: TONES[tone(i)], row: syllables ? i % 2 : 0 })),
      });
    };
    measure();
    document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // `parts` her çizimde yeni dizi olabilir; içeriği `key` ile izleniyor.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [text, key, syllables]);

  return (
    <span data-parts={key} className={`relative inline-block pb-3 ${className}`}>
      <span
        ref={word}
        lang="ar"
        dir="rtl"
        className="inline-block whitespace-nowrap bg-clip-text font-(family-name:--font-arabic-tr) leading-[1.9] text-ink-900 dark:text-cream-100"
        style={{
          padding: `${room.top}em ${room.side}em ${room.bottom}em`,
          ...(drawn && parts.length > 0 && { backgroundImage: drawn.image, color: "transparent" }),
        }}
      >
        {text}
      </span>
      {drawn?.lines.map((l, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute h-1 rounded-full"
          style={{ left: l.left + 2, width: Math.max(3, l.right - l.left - 4), bottom: l.row ? 0 : 6, background: l.color }}
        />
      ))}
    </span>
  );
}
