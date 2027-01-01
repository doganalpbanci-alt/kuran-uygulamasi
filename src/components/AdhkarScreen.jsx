import { useEffect, useRef, useState } from "react";
import {
  ADHKAR_PERIODS,
  adhkarItems,
  countAdhkar,
  getAdhkarCounts,
  resetAdhkar,
} from "../lib/adhkar";
import { quranEntryFor, quranGroupEntries } from "../lib/dailyRecitations";
import SourceLine from "./SourceLine";

function AdhkarText({ text }) {
  return (
    <>
      <p
        dir="rtl"
        lang="ar"
        className="mt-3 text-right font-(family-name:--font-arabic) text-[calc(1.75rem*var(--font-scale,1))] leading-[2.1] text-ink-900 dark:text-cream-100"
      >
        {text.arabic}
      </p>
      <p className="mt-3 font-(family-name:--font-reading) text-[calc(1rem*var(--font-scale,1))] leading-relaxed text-ink-700/80 dark:text-cream-200/70">
        {text.transliteration}
      </p>
      <p className="mt-3 font-(family-name:--font-reading) text-[calc(1rem*var(--font-scale,1))] leading-relaxed text-ink-900 dark:text-cream-100">
        {text.meaning}
      </p>
    </>
  );
}

/** Kur'an metni burada tekrar yazılmaz; okuma ekranı açılır. */
function QuranLinks({ item, onOpen }) {
  const entries =
    item.type === "quran-group"
      ? quranGroupEntries(item)
      : [quranEntryFor(item)].filter(Boolean);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {entries.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => onOpen(e.id)}
          className="min-h-11 rounded-full border border-teal-600/30 px-4 text-sm text-teal-700 dark:border-cream-200/30 dark:text-cream-100"
        >
          {e.name} oku →
        </button>
      ))}
    </div>
  );
}

function Counter({ name, count, target, onCount, onReset }) {
  const done = count >= target;
  return (
    <div className="mt-4 flex items-stretch gap-2">
      <button
        type="button"
        onClick={onCount}
        disabled={done}
        aria-label={done ? `${name}: tamamlandı` : `${name}: okudum, ${count} / ${target}`}
        className={`min-h-14 flex-1 rounded-2xl text-base font-semibold transition ${
          done
            ? "bg-teal-600/10 text-teal-700 dark:bg-white/10 dark:text-gold-500"
            : "bg-teal-600 text-cream-50 active:opacity-80"
        }`}
      >
        {done ? "✓ Tamamlandı" : `Okudum · ${count} / ${target}`}
      </button>
      {count > 0 && (
        <button
          type="button"
          onClick={onReset}
          aria-label={`${name}: sayacı sıfırla`}
          className="min-w-14 rounded-2xl border border-teal-600/25 text-lg text-teal-700 dark:border-cream-200/25 dark:text-cream-100"
        >
          ↺
        </button>
      )}
    </div>
  );
}

/** Sabah ve akşam duaları: bir vaktin bütün duaları sırayla, sayaçlarıyla. */
export default function AdhkarScreen({
  period,
  focusId,
  onChangePeriod,
  onBack,
  onOpenSurah,
}) {
  const [counts, setCounts] = useState(getAdhkarCounts);
  const focusRef = useRef(null);

  // Kur'an'dan dönünce aynı karta; öteki açılışlarda sayfanın başına.
  useEffect(() => {
    if (focusRef.current) focusRef.current.scrollIntoView({ block: "center" });
    else window.scrollTo(0, 0);
  }, [period]);

  // Uygulama arka planda kalıp yeni günde açılırsa sayaçlar yenilensin.
  useEffect(() => {
    const refresh = () => setCounts(getAdhkarCounts());
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  const { title, when } = ADHKAR_PERIODS.find((p) => p.id === period);
  const items = adhkarItems(period);
  const countOf = (id) => counts[period][id] || 0;
  const doneCount = items.filter(({ item, target }) => countOf(item.id) >= target).length;
  const firstDisputed = items.find(({ item }) => item.grade === "ihtilafli")?.item.id;

  return (
    <div className="flex min-h-full flex-col px-5 pb-8">
      <div className="sticky top-0 z-10 -mx-5 bg-cream-50 px-5 pb-3 pt-4 dark:bg-[#14211c]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-teal-700 dark:text-gold-500"
          >
            ← Geri
          </button>
          <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">
            {title}
          </h1>
          <span
            role="status"
            aria-label={`${items.length} duadan ${doneCount} tanesi tamam`}
            className="w-12 text-right text-sm font-medium text-teal-700 dark:text-gold-500"
          >
            {doneCount} / {items.length}
          </span>
        </div>
        <div
          role="group"
          aria-label="Vakit"
          className="mt-3 flex rounded-full bg-teal-600/10 p-0.5 text-sm dark:bg-white/5"
        >
          {ADHKAR_PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangePeriod(p.id)}
              aria-pressed={period === p.id}
              className={`flex-1 rounded-full px-3 py-2 font-medium transition ${
                period === p.id
                  ? "bg-teal-600 text-cream-50 shadow-sm"
                  : "text-teal-700 dark:text-cream-100"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-ink-700/70 dark:text-cream-200/70">
        {when} Hepsini okumak gerekmez; sayaçlar her gün kendiliğinden sıfırlanır.
      </p>

      <ul className="mt-4 flex flex-col gap-4">
        {items.map(({ item, target, text }) => (
          <li key={item.id} ref={item.id === focusId ? focusRef : null}>
            {item.id === firstDisputed && (
              <div className="mb-3 mt-2">
                <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">
                  Derecesi tartışmalı olanlar
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-700/70 dark:text-cream-200/70">
                  Hadis âlimlerinin bir kısmı bu rivayetleri kabul etmiş, bir kısmı zayıf
                  bulmuştur.
                </p>
              </div>
            )}
            <div className="rounded-2xl border border-teal-600/15 bg-white/60 px-5 py-4 shadow-sm dark:border-cream-200/15 dark:bg-white/5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-semibold text-ink-900 dark:text-cream-100">
                  {item.name}
                </h3>
                <span className="shrink-0 text-xs font-medium text-teal-700 dark:text-gold-500">
                  {target} defa
                </span>
              </div>
              {item.type === "dhikr" ? (
                <AdhkarText text={text} />
              ) : (
                <QuranLinks item={item} onOpen={(id) => onOpenSurah(id, item.id)} />
              )}
              {item.virtue && (
                <p className="mt-3 text-sm leading-relaxed text-ink-700/80 dark:text-cream-200/70">
                  {item.virtue}
                </p>
              )}
              <SourceLine item={item} />
              <Counter
                name={item.name}
                count={countOf(item.id)}
                target={target}
                onCount={() => setCounts(countAdhkar(period, item.id, target))}
                onReset={() => setCounts(resetAdhkar(period, item.id))}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
