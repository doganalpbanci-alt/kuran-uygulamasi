/** Ders ekranlarındaki Arapça yazı: uygulamayla gelen yazı tipiyle, sağdan sola. */
export function Arabic({ children, className = "text-7xl", label }) {
  return (
    <span
      lang="ar"
      dir="rtl"
      aria-label={label}
      className={`font-(family-name:--font-arabic-tr) leading-[1.9] text-ink-900 dark:text-cream-100 ${className}`}
    >
      {children}
    </span>
  );
}

/** Ders başlığı; içindeki harfler Arapça yazı tipiyle gösterilir. */
export function LessonTitle({ title, className = "" }) {
  const [name, letters] = title.split(/(?<=:) (?=\p{Script=Arabic})/u);
  return (
    <span className={className}>
      {name}
      {letters && (
        <>
          {" "}
          <Arabic className="text-2xl">{letters}</Arabic>
        </>
      )}
    </span>
  );
}
