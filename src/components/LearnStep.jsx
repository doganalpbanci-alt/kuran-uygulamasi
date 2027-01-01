import { useCallback, useEffect, useRef, useState } from "react";
import { getEntry } from "../lib/dataStore";
import { verseClip, wordClip } from "../lib/learn/audio";
import { POSITIONS, parseRef, promptShape, shapeAt, wordText } from "../lib/learn/content";
import { introOf, lessonOf } from "../lib/learn/curriculum";
import { FORGOT, HARD, REMEMBERED } from "../lib/learn/schedule";
import { teacherClip } from "../lib/learn/sounds";
import { useClipPlayer } from "../hooks/useClipPlayer";
import { useSoundPlayer } from "../hooks/useSoundPlayer";
import RecordDialog from "./RecordDialog";
import { Arabic, LessonTitle } from "./LearnText";

const POSITION_LABELS = { basta: "başında", ortada: "ortasında", sonda: "sonunda" };
const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 disabled:opacity-60 dark:bg-gold-500 dark:text-ink-900";
const OUTLINE =
  "min-h-12 rounded-xl border border-teal-600/30 px-4 py-3 text-base text-teal-700 disabled:opacity-60 dark:border-cream-200/30 dark:text-cream-100";
const NOTE = "text-center text-sm text-ink-700/70 dark:text-cream-200/70";

/** Kâri kaydını çalan düğme. Ses yoksa ya da çalınamıyorsa nedenini yazar. */
function ListenButton({ load, label, quiet = false }) {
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

const SILENT = "Bu sesin hoca kaydı yok; bu adım sessiz.";
const TRAITS = { kalın: "kalın harf", peltek: "peltek harf", boğaz: "boğaz harfi" };

/**
 * Ögenin onaylı hoca sesi: undefined aranıyor, null yok. Adım açılınca bir kez
 * kendiliğinden çalınır; telefon izin vermezse düğme kalır.
 */
function useTeacherSound(item, hasSound) {
  const { play, stop, playing } = useSoundPlayer();
  const [wav, setWav] = useState(hasSound ? undefined : null);
  const [heard, setHeard] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasSound) return;
    let cancelled = false;
    teacherClip(item.id).then(async (found) => {
      if (cancelled) return;
      setWav(found);
      if (found && (await play([found])) === "done" && !cancelled) setHeard(true);
    });
    return () => {
      cancelled = true;
    };
    // Her adım kendi bileşenini kurar; öge adım boyunca değişmez.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listen = async () => {
    if (playing >= 0) return stop();
    const result = await play([wav]);
    if (result === "done") setHeard(true);
    if (result === "failed") setFailed(true);
  };
  return { wav, heard, failed, listen, stop, playing: playing >= 0 };
}

function TeacherButton({ sound, label = "Dinle" }) {
  return (
    <button type="button" onClick={sound.listen} className={`${OUTLINE} w-full`}>
      {sound.playing ? "■ Durdur" : `▶ ${label}`}
    </button>
  );
}

function RecordButton({ onRecord, locked }) {
  return (
    <button type="button" disabled={locked} onClick={onRecord} className={`${OUTLINE} w-full`}>
      ● Kendini kaydet
    </button>
  );
}

function Intro({ content, item, hasSound, onDone, onRecord, locked }) {
  const sound = useTeacherSound(item, hasSound);
  const info = introOf(content, item);
  const isLetter = item.type === "harf";
  const text = "text-center text-sm text-ink-900 dark:text-cream-100";
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <LessonTitle title={lessonOf(content, item).title} className={NOTE} />
        <p className={NOTE}>{isLetter ? "Yeni harf" : `Yeni hece: ${info.name.toLocaleLowerCase("tr")}`}</p>
        <Arabic className="text-8xl">{item.text}</Arabic>
        {isLetter ? (
          <>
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
            <p className={text}>Çıkış yeri: {info.mahrec}.</p>
          </>
        ) : (
          <p className={text}>{[info.body, info.extra].filter(Boolean).join(" ")}</p>
        )}
        {info.ozellik.length > 0 && (
          <p className={text}>Özelliği: {info.ozellik.map((t) => TRAITS[t]).join(", ")}.</p>
        )}
        <p className="text-center text-xs text-ink-700/70 dark:text-cream-200/70">Kaynak: {info.source}</p>
        {(sound.wav === null || sound.failed) && (
          <p role="status" className={NOTE}>
            {sound.failed ? "Ses çalınamadı; bu adım sessiz." : SILENT}
          </p>
        )}
      </div>
      <div className="mt-2 flex flex-col gap-2">
        {sound.wav && <TeacherButton sound={sound} />}
        <RecordButton locked={locked} onRecord={() => { sound.stop(); onRecord(); }} />
        <button type="button" disabled={locked} onClick={() => onDone()} className={PRIMARY}>
          Devam
        </button>
      </div>
    </>
  );
}

function Choice({ open, item, step, options, feedback, hasSound, elapsed, onAnswer, onNext, onRecord, locked }) {
  const sound = useTeacherSound(item, hasSound);
  const heardAt = useRef(0);
  const position = item.type === "harf" ? POSITIONS[step.p] : "basta";
  const right = feedback?.chosen === item.id;
  // Ses varsa yazılış gösterilmez, duyulanın yazılışı seçilir. Çalınamazsa soru görsel sürer.
  const loading = sound.wav === undefined;
  const listening = Boolean(sound.wav) && !sound.failed;
  const prompt = promptShape(item.text, position);
  const noun = item.type === "harf" ? "harf" : "hece";
  const place = `kelime ${POSITION_LABELS[position]}ki hâlini seç`;

  // Yanıt süresi sesin bitiminden ölçülür: dinlemek yavaşlık sayılmasın.
  useEffect(() => {
    if (sound.heard || sound.failed) heardAt.current = elapsed();
  }, [sound.heard, sound.failed, elapsed]);

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        {loading ? null : listening ? (
          <>
            <p className={NOTE}>{`Duyduğun ${noun === "harf" ? "harfin" : "hecenin"} ${place}`}</p>
            {feedback ? (
              <Arabic className="text-8xl">{item.text}</Arabic>
            ) : (
              <span aria-hidden="true" className="text-7xl">🔊</span>
            )}
            <TeacherButton sound={sound} label={sound.heard ? "Yeniden dinle" : "Dinle"} />
          </>
        ) : (
          <>
            <p className={NOTE}>
              {prompt.joined
                ? `Kendinden önceki harfe böyle bağlanan ${noun === "harf" ? "harfin" : "hecenin"} ${place}`
                : `Bu ${noun === "harf" ? "harfin" : "hecenin"} ${place}`}
            </p>
            <Arabic className="text-8xl">{prompt.text}</Arabic>
            <p role="status" className={NOTE}>
              {sound.failed ? "Ses çalınamadı; bu adım sessiz." : SILENT}
            </p>
          </>
        )}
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
              disabled={locked || Boolean(feedback) || loading || (listening && !sound.heard)}
              onClick={() => onAnswer(id, Math.max(0, elapsed() - heardAt.current))}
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
      <div className={`mt-3 flex flex-col gap-2 ${feedback ? "" : "invisible"}`}>
        <RecordButton locked={locked || !feedback} onRecord={() => { sound.stop(); onRecord(); }} />
        <button type="button" disabled={locked || !feedback} onClick={onNext} className={PRIMARY}>
          Devam
        </button>
      </div>
    </>
  );
}

const RATINGS = [
  [FORGOT, "✗", "Okuyamadım"],
  [HARD, "~", "Zorlandım"],
  [REMEMBERED, "✓", "Okudum"],
];

function Word({ pack, item, recording, onRate, onRecord, locked }) {
  const { surah, verse } = parseRef(item.ref);
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className={NOTE}>Sesli oku, sonra kâriden dinleyip karşılaştır</p>
        <Arabic>{wordText(pack, item.ref)}</Arabic>
        <p className={NOTE}>{placeName(surah, verse)}</p>
      </div>
      <ListenButton load={() => wordClip(item.ref)} label="Dinle" quiet={recording} />
      <div className="mt-2">
        <RecordButton locked={locked} onRecord={onRecord} />
      </div>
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
export default function LearnStep({
  content, open, pack, sounds, step, options, feedback, paused, onDone: finish, onNext, onSent,
}) {
  const [recording, setRecording] = useState(false);
  const ms = useStepTimer(paused || recording);
  // Önceki adımın düğmesine iki kez dokunmak bu adımı yanıtlamasın.
  const [locked, setLocked] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const onDone = (answer) => finish(answer, ms());

  if (step.k === "dinle") return <Listen pack={pack} step={step} onDone={onDone} locked={locked} />;
  const item = open.get(step.i);
  const shared = { item, locked, hasSound: sounds.has(item.id), onRecord: () => setRecording(true) };
  return (
    <>
      {step.k === "tanit" ? (
        <Intro {...shared} content={content} onDone={onDone} />
      ) : item.type === "kelime" ? (
        <Word {...shared} pack={pack} recording={recording} onRate={(rating) => onDone({ rating, ms: ms() })} />
      ) : (
        <Choice
          {...shared}
          open={open}
          step={step}
          options={options}
          feedback={feedback}
          elapsed={ms}
          onAnswer={(chosen, time) => onDone({ chosen, ms: time })}
          onNext={onNext}
        />
      )}
      {recording && (
        <RecordDialog
          item={item}
          text={item.text ?? wordText(pack, item.ref)}
          onSent={onSent}
          onClose={() => setRecording(false)}
        />
      )}
    </>
  );
}
