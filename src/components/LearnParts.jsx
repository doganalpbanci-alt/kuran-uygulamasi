import { useEffect, useState } from "react";
import { useClipPlayer } from "../hooks/useClipPlayer";
import { verseClip, wordClip } from "../lib/learn/audio";

/** Ders adımlarının ortak parçaları. */
export const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 disabled:opacity-60 dark:bg-gold-500 dark:text-ink-900";
export const OUTLINE =
  "min-h-12 rounded-xl border border-teal-600/30 px-4 py-3 text-base text-teal-700 disabled:opacity-60 dark:border-cream-200/30 dark:text-cream-100";
export const NOTE = "text-center text-sm text-ink-700/70 dark:text-cream-200/70";

/** Kâri kaydını çalan düğme. Ses yoksa ya da çalınamıyorsa nedenini yazar. */
export function ListenButton({ load, label, quiet = false, onPlay }) {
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

  // Kayıt penceresi açıkken kâri çalmaz; yoksa kullanıcının kaydına karışırdı.
  useEffect(() => {
    if (quiet) stop();
  }, [quiet, stop]);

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
          onClick={() => {
            if (playing) return stop();
            onPlay?.();
            play(clip);
          }}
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

/**
 * Kelimenin ya da komşusuyla birlikte bölümün ("s:a:k-m") kâri sesi. Kesimi hiçbir
 * kâride güvenilir değilse başka kelimenin sesi duyulmasın diye ayetin tamamı çalar.
 */
export function WordSound({ clip, label, ...rest }) {
  const [whole, setWhole] = useState(false);
  const load = async () => {
    const found = await wordClip(clip);
    setWhole(!found);
    return found ?? verseClip(clip.replace(/:[^:]+$/, ""));
  };
  return <ListenButton load={load} label={whole ? `${label} (ayrı kesimi yok, ayetin tamamı çalar)` : label} {...rest} />;
}

export function RecordButton({ onRecord, locked }) {
  return (
    <button type="button" disabled={locked} onClick={() => onRecord()} className={`${OUTLINE} w-full`}>
      ● Kendini kaydet
    </button>
  );
}

/** ⚑ işaretli derslerde, kaynağın tek başına yetmediği söylenir. */
export const TEACHER_CHECK = "Bu dersin metni hoca kontrolü bekliyor.";
