import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { verseClip } from "../lib/learn/audio";
import { POSITIONS, promptShape, shapeAt } from "../lib/learn/content";
import { introOf, lessonOf } from "../lib/learn/curriculum";
import { placeName } from "../lib/learn/place";
import { refOf, spanOf, wordItem } from "../lib/learn/rules";
import { teacherClip } from "../lib/learn/sounds";
import { useSoundPlayer } from "../hooks/useSoundPlayer";
import RecordDialog from "./RecordDialog";
import { ListenButton, NOTE, OUTLINE, PRIMARY, RecordButton } from "./LearnParts";
import { Arabic, LessonTitle } from "./LearnText";
import { Reading, RuleIntro } from "./LearnWord";

const POSITION_LABELS = { basta: "başında", ortada: "ortasında", sonda: "sonunda" };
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
  const [withModel, setWithModel] = useState(true);
  const ms = useStepTimer(paused || recording);
  // Önceki adımın düğmesine iki kez dokunmak bu adımı yanıtlamasın.
  const [locked, setLocked] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const onDone = (answer) => finish(answer, ms());
  const item = open.get(step.i);
  // Kelimede ve kural sorusunda kaydedilen, ekrandaki kelimedir. Kayıt penceresi
  // ögeyi izler; her çizimde yeni nesne verilirse süren kayıt kesilirdi.
  const spoken = useMemo(
    () => {
      if (!item || item.text) return item;
      if (step.k !== "soru") return null;
      const { text, clip } = spanOf(item, refOf(item, step), pack);
      return { ...wordItem(refOf(item, step)), shown: text, clip };
    },
    [item, step, pack],
  );

  if (step.k === "dinle") return <Listen pack={pack} step={step} onDone={onDone} locked={locked} />;
  const shared = { item, locked, hasSound: sounds.has(item.id), onRecord: (model = true) => {
      setWithModel(model);
      setRecording(true);
    },
  };
  return (
    <>
      {step.k === "tanit" && item.type === "kural" ? (
        <RuleIntro content={content} pack={pack} item={item} onDone={onDone} locked={locked} />
      ) : step.k === "tanit" ? (
        <Intro {...shared} content={content} onDone={onDone} />
      ) : !item.text ? (
        <Reading
          {...shared}
          content={content}
          pack={pack}
          step={step}
          feedback={feedback}
          recording={recording}
          onRate={(rating) => onDone({ rating, ms: ms() })}
          onAnswer={(chosen, right) => onDone({ chosen, right, ms: ms() })}
          onNext={onNext}
        />
      ) : (
        <Choice
          {...shared}
          open={open}
          step={step}
          options={options}
          feedback={feedback}
          elapsed={ms}
          onAnswer={(chosen, time) => onDone({ chosen, right: chosen === item.id, ms: time })}
          onNext={onNext}
        />
      )}
      {recording && (
        <RecordDialog
          item={spoken}
          text={spoken.text ?? spoken.shown}
          withModel={withModel}
          onSent={onSent}
          onClose={() => setRecording(false)}
        />
      )}
    </>
  );
}
