import { gradeLabel } from "../lib/dailyRecitations";

/** Bir öğenin kaynağı, hadis derecesi ve varsa anlamın alındığı yer. */
export default function SourceLine({ item }) {
  const grade = gradeLabel(item);
  return (
    <div className="mt-2 text-[11px] leading-relaxed text-ink-700/60 dark:text-cream-200/60">
      <p>Kaynak: {item.source}</p>
      {grade && (
        <p>
          Derece: <span className="font-semibold">{grade}</span>
          {item.gradeNote && ` (${item.gradeNote})`}
        </p>
      )}
      {item.meaningSource && <p>Anlam: {item.meaningSource}</p>}
    </div>
  );
}
