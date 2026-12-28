import { useCallback, useEffect, useRef, useState } from "react";
import { getEntry } from "../lib/dataStore";
import { verseClip, wordClip } from "../lib/learn/audio";
import { POSITIONS, parseRef, shapeAt, wordText } from "../lib/learn/content";
import { FORGOT, HARD, REMEMBERED } from "../lib/learn/schedule";
import { useClipPlayer } from "../hooks/useClipPlayer";

const POSITION_LABELS = { basta: "başında", ortada: "ortasında", sonda: "sonunda" };
const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 disabled:opacity-60 dark:bg-gold-500 dark:text-ink-900";
const OUTLINE =
  "min-h-12 rounded-xl border border-teal-600/30 px-4 py-3 text-base text-teal-700 disabled:opacity-60 dark:border-cream-200/30 dark:text-cream-100";
const NOTE = "text-center text-sm text-ink-700/70 dark:text-cream-200/70";

function Arabic({ children, className = "text-7xl", label }) {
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

/** Kâri kaydını çalan düğme. Ses yoksa ya da çalınamıyorsa nedenini yazar. */
function ListenButton({ load, label }) {
  const { play, stop, playing, problem } = useClipPlayer();
  const [clip, setClip] = useState(undefined); // undefined: aranıyor, null: yok
  const [unread, setUnread] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const find = () =>
      load().then(
        (c) => {
          if (cancelled) return;
          setClip(c);
          setUnread(false);
        },
        () => !cancelled && setUnread(true),
      );
    find();
    window.addEventListener("online", find);
    return () => {
      cancelled = true;
      window.removeEventListener("online", find);
    };
    // Her adım kendi bileşenini kurar; `load` adım boyunca değişmez.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const message = unread
    ? "Ses bilgisi bu cihazda yok. İnternete bağlanınca dinleyebilirsin; dersi sessiz sürdürebilirsin."
    : clip === null
      ? "Bu kelimenin kâri kaydı bulunamadı; bu adım sessiz."
      : problem === "offline"
        ? "Bu ses indirilmemiş ve internet yok. Dersi sessiz sürdürebilirsin."
        : problem === "failed"
          ? "Ses çalınamadı. Yeniden deneyebilir ya da dersi sessiz sürdürebilirsin."
          : null;

  return (
    <div className="flex flex-col gap-2">
      {unread && (
        <button type="button" onClick={() => setAttempt(attempt + 1)} className={`${OUTLINE} w-full`}>
          Sesi yeniden dene
        </button>
      )}
      {!unread && clip !== null && (
        <button
          type="button"
          disabled={!clip}
          onClick={() => (playing ? stop() : play(clip))}
          className={`${OUTLINE} w-full`}
        >
          {playing ? "■ Durdur" : `▶ ${label}`}
        </button>
      )}
      {message ? (
        <p role="status" className="text-center text-sm text-red-600 dark:text-red-400">
          {message}
        </p>
      ) : (
        clip && <p className={NOTE}>Kâri: {clip.reciter}</p>
      )}
    </div>
  );
}

const placeName = (surah, verse) => `${getEntry(surah)?.name ?? surah} suresi, ${verse}. ayet`;

function Intro({ item, onDone, locked }) {
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <p className={NOTE}>{item.type === "harf" ? "Yeni harf" : "Yeni hece"}</p>
        <Arabic className="text-8xl">{item.text}</Arabic>
        {item.type === "harf" && (
          <dl className="flex w-full flex-row-reverse justify-around">
            {POSITIONS.map((p) => (
              <div key={p} className="flex flex-col-reverse items-center">
                <dt className="text-xs text-ink-700/70 dark:text-cream-200/70">{POSITION_LABELS[p]}</dt>
                <dd>
                  <Arabic className="text-5xl">{shapeAt(item.text, p)}</Arabic>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className={NOTE}>
          Sesi henüz yok; bu adım sessiz. Tek harf ve hece sesleri hoca kaydıyla eklenecek.
        </p>
      </div>
      <button type="button" disabled={locked} onClick={() => onDone()} className={PRIMARY}>
        Devam
      </button>
    </>
  );
}

function Choice({ open, item, step, options, feedback, onAnswer, onNext, locked }) {
  const position = item.type === "harf" ? POSITIONS[step.p] : "basta";
  const right = feedback?.chosen === item.id;
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <p className={NOTE}>
          {`Bu ${item.type === "harf" ? "harfin" : "hecenin"} kelime ${POSITION_LABELS[position]}ki hâlini seç`}
        </p>
        <Arabic className="text-8xl">{item.text}</Arabic>
        <p className={NOTE}>Sesi henüz yok; bu adım sessiz.</p>
      </div>
      <p role="status" className="min-h-7 text-center text-base font-medium text-ink-900 dark:text-cream-100">
        {feedback && (right ? "✓ Doğru" : "✗ Yanlış. Doğrusu ✓ işaretli.")}
      </p>
      <div dir="rtl" className="mt-2 grid grid-cols-2 gap-3">
        {options.map((id) => {
          const mark = !feedback ? "" : id === item.id ? "✓" : id === feedback.chosen ? "✗" : "";
          return (
            <button
              key={id}
              type="button"
              data-option={id}
              disabled={locked || Boolean(feedback)}
              onClick={() => onAnswer(id)}
              className={`relative min-h-24 rounded-2xl border transition ${
                mark === "✓"
                  ? "border-2 border-teal-600 bg-teal-600/10 dark:border-gold-500 dark:bg-gold-500/10"
                  : mark === "✗"
                    ? "border-2 border-dashed border-red-600 dark:border-red-400"
                    : "border-teal-600/20 bg-white/60 dark:border-cream-200/20 dark:bg-white/5"
              }`}
            >
              <Arabic className="text-5xl">{shapeAt(open.get(id).text, position)}</Arabic>
              {mark && (
                <span className="absolute start-3 top-2 text-lg text-ink-900 dark:text-cream-100">{mark}</span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={locked || !feedback}
        onClick={onNext}
        className={`${PRIMARY} mt-3 ${feedback ? "" : "invisible"}`}
      >
        Devam
      </button>
    </>
  );
}

const RATINGS = [
  [FORGOT, "✗", "Unuttum"],
  [HARD, "~", "Zorlandım"],
  [REMEMBERED, "✓", "Hatırladım"],
];

function Word({ pack, item, onRate, locked }) {
  const { surah, verse } = parseRef(item.ref);
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className={NOTE}>Sesli oku, sonra kâriden dinleyip karşılaştır</p>
        <Arabic>{wordText(pack, item.ref)}</Arabic>
        <p className={NOTE}>{placeName(surah, verse)}</p>
      </div>
      <ListenButton load={() => wordClip(item.ref)} label="Dinle" />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {RATINGS.map(([rating, icon, label]) => (
          <button
            key={rating}
            type="button"
            disabled={locked}
            onClick={() => onRate(rating)}
            className={`${OUTLINE} flex flex-col items-center px-1`}
          >
            <span aria-hidden="true">{icon}</span>
            <span className="text-sm">{label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Listen({ pack, step, onDone, locked }) {
  const [surah, verse] = step.v.split(":");
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className={NOTE}>Okuduğun kelimenin ayetini baştan sona dinle</p>
        <p className="text-center">
          <Arabic className="text-3xl">{pack.verses[step.v].join("")}</Arabic>
        </p>
        <p className={NOTE}>{placeName(surah, verse)}</p>
      </div>
      <ListenButton load={() => verseClip(step.v)} label="Ayeti dinle" />
      <button type="button" disabled={locked} onClick={() => onDone()} className={`${PRIMARY} mt-3`}>
        Devam
      </button>
    </>
  );
}

/** Adımın ekranda geçen süresi (ms). Uygulama arkadayken ve `paused` iken durur. */
function useStepTimer(paused) {
  const timer = useRef({ total: 0, since: null });
  useEffect(() => {
    const t = timer.current;
    const pause = () => {
      if (t.since !== null) t.total += performance.now() - t.since;
      t.since = null;
    };
    const update = () => {
      pause();
      if (!paused && document.visibilityState === "visible") t.since = performance.now();
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      pause();
    };
  }, [paused]);
  return useCallback(() => {
    const { total, since } = timer.current;
    return total + (since === null ? 0 : performance.now() - since);
  }, []);
}

/** Tek ders adımı. Yeni adım için `key` ile baştan kurulur. */
export default function LearnStep({ open, pack, step, options, feedback, paused, onDone: finish, onNext }) {
  const ms = useStepTimer(paused);
  // Önceki adımın düğmesine iki kez dokunmak bu adımı yanıtlamasın.
  const [locked, setLocked] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const onDone = (answer) => finish(answer, ms());

  if (step.k === "dinle") return <Listen pack={pack} step={step} onDone={onDone} locked={locked} />;
  const item = open.get(step.i);
  if (step.k === "tanit") return <Intro item={item} onDone={onDone} locked={locked} />;
  if (item.type === "kelime") {
    return (
      <Word pack={pack} item={item} locked={locked} onRate={(rating) => onDone({ rating, ms: ms() })} />
    );
  }
  return (
    <Choice
      open={open}
      item={item}
      step={step}
      options={options}
      feedback={feedback}
      locked={locked}
      onAnswer={(chosen) => onDone({ chosen, ms: ms() })}
      onNext={onNext}
    />
  );
}
