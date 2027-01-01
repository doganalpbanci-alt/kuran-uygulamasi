import { useEffect, useMemo, useState } from "react";
import { useClipPlayer } from "../hooks/useClipPlayer";
import { getEntry } from "../lib/dataStore";
import { verseClip } from "../lib/learn/audio";
import { ruleInfo } from "../lib/learn/curriculum";
import { PLACES_SOURCE, SURAHS, hasPause, openVerse, stopNote, verseCount, surahAudioUrls, verseItem, verseVoice } from "../lib/learn/surahs";
import { isReady } from "../lib/learn/thresholds";
import { ListenButton, NOTE, OUTLINE, PRIMARY, WordSound } from "./LearnParts";
import { Arabic, LessonTitle } from "./LearnText";
import MarkedWord from "./MarkedWord";
import OfflineToggle from "./OfflineToggle";
import RecordDialog from "./RecordDialog";

const TEXT = "text-sm text-ink-900 dark:text-cream-100";
const CARD = "mt-4 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15";
const BACK = "min-h-11 pr-4 text-sm text-teal-700 dark:text-gold-500";

const STEPS = [
  { name: "Dinle", note: "Yalnızca dinle; okunan kelimeyi gözünle izle.", slow: true },
  { name: "Birlikte", note: "Kâriyle birlikte, yavaş oku.", slow: true },
  { name: "Hızında", note: "Kârinin kendi hızında, onunla birlikte oku." },
  { name: "Kendin", note: "Kâri çalmadan kendin oku. İstersen kaydet, sonra kâriyle karşılaştır.", alone: true },
];
const RATES = [0.5, 0.75, 1];
const TIMES = [1, 3, 5];
const label = (n) => String(n).replace(".", ",");

function Choices({ title, list, value, onChange, unit }) {
  return (
    <div role="group" aria-label={title} className="flex items-center gap-2">
      <span className={`${TEXT} w-14`}>{title}</span>
      {list.map((x) => (
        <button
          key={x}
          type="button"
          aria-pressed={value === x}
          onClick={() => onChange(x)}
          className={`min-h-11 flex-1 rounded-xl border px-2 text-sm ${
            value === x
              ? "border-2 border-teal-600 bg-teal-600/10 text-ink-900 dark:border-gold-500 dark:bg-gold-500/10 dark:text-cream-100"
              : "border-teal-600/30 text-teal-700 dark:border-cream-200/30 dark:text-cream-100"
          }`}
        >
          {label(x)}{unit}
        </button>
      ))}
    </div>
  );
}

/** Ayetin çalınması: hız, tekrar ve okunan kelimenin takibi. */
function Player({ verseKey, step, quiet, onPlay, onWord }) {
  const { play, stop, playing, problem } = useClipPlayer();
  const [voice, setVoice] = useState(undefined); // undefined: aranıyor, null: okunamadı
  const [rate, setRate] = useState(0.75);
  const [times, setTimes] = useState(1);

  useEffect(() => {
    let cancelled = false;
    const find = () => verseVoice(verseKey).then((v) => !cancelled && setVoice(v), () => !cancelled && setVoice(null));
    find();
    window.addEventListener("online", find);
    return () => {
      cancelled = true;
      window.removeEventListener("online", find);
    };
  }, [verseKey]);

  useEffect(() => {
    if (!playing) onWord(null);
  }, [playing, onWord]);
  useEffect(() => () => onWord(null), [onWord]); // Basamak değişince takip de kalkar.
  useEffect(() => {
    if (quiet) stop();
  }, [quiet, stop]);
  // Hız, basamak ya da ayet değişince süren ses durur; kendiliğinden yeniden başlamaz.
  useEffect(() => stop(), [stop, step, rate, times, verseKey]);

  const start = () => {
    if (playing) return stop();
    onPlay();
    play({ url: voice.url, rate: step.slow ? rate : 1, times }, undefined, (ms) => {
      const at = voice.words.findIndex((w) => w && w.start <= ms && ms < w.end);
      onWord(at < 0 ? null : at);
    });
  };
  const error =
    voice === null ? "Ses bilgisi bu cihazda yok. İnternete bağlanınca dinleyebilirsin."
    : problem === "offline" ? "Bu ses indirilmemiş ve internet yok."
    : problem === "failed" ? "Ses çalınamadı. Yeniden dene."
    : null;
  return (
    <div className="mt-3 flex flex-col gap-2">
      {step.slow && <Choices title="Hız" list={RATES} value={rate} onChange={setRate} unit="×" />}
      <Choices title="Tekrar" list={TIMES} value={times} onChange={setTimes} unit=" kez" />
      <button type="button" disabled={!voice} onClick={start} className={PRIMARY}>
        {playing ? "■ Durdur" : "▶ Ayeti dinle"}
      </button>
      {error && <p role="status" className="text-center text-sm text-red-600 dark:text-red-400">{error}</p>}
      {voice && (
        <p className={NOTE}>
          Kâri: {voice.reciter}.
          {voice.closed > 0 && ` ${voice.closed === voice.words.length ? "Bu kayıtta kelime takibi yok" : `${voice.closed} kelimede takip yok`}: zamanı sesle doğrulanamadı.`}
          {voice.stops.length > 0 && " Bu kayıtta kâri ayetin içinde de duruyor; işaretler durmadan okuyuşa göredir."}
        </p>
      )}
    </div>
  );
}

const STATES = { ready: "✓ öğrendin", seen: "çalışıyorsun", none: "henüz gelmedi" };

/** Dokunulan kelime: işaretli yerler, sonunda durma ve hangi derslerde öğrenildiği. */
function WordPanel({ content, state, verse, verseKey, index, quiet, onPlay }) {
  const word = verse.words[index];
  const last = index === verse.words.length - 1;
  const vakf = ruleInfo(content, content.items.find((it) => it.id === "kural-vakf"));
  const stop = last ? stopNote(word.text) : null;
  const stageOf = (lesson) => {
    const ids = content.items.filter((it) => lesson.parts.includes(it.part)).map((it) => it.id);
    return ids.every((id) => isReady(state.items[id])) ? "ready" : ids.some((id) => state.items[id]) ? "seen" : "none";
  };
  // Aynı kelimelerin sesi bir kez gösterilir.
  const clips = [...new Set(word.places.map((n) => verse.places[n].clip))];
  const [playing, setPlaying] = useState(null);
  return (
    <section className={CARD} aria-label="Seçilen kelime" data-word={index + 1}>
      <p className="text-center">
        {word.parts.length ? <MarkedWord text={word.text} parts={word.parts} className="text-5xl" /> : <Arabic className="text-5xl">{word.text}</Arabic>}
      </p>
      {clips.length > 0 && <p className={`${TEXT} text-center`}>İşaretli yerlerde kârinin okuyuşunu dinle, aynısını yap.</p>}
      <div className="mt-2 flex flex-col gap-2">
        {(clips.length ? clips : [`${verseKey}:${index + 1}`]).map((clip) => {
          const [from, to] = clip.split(":")[2].split("-").map(Number);
          return (
            <WordSound
              key={clip}
              clip={clip}
              label={to ? `${from}. ve ${to}. kelimeyi birlikte dinle` : "Kelimeyi dinle"}
              quiet={quiet || (playing !== null && playing !== clip)}
              onPlay={() => {
                setPlaying(clip);
                onPlay();
              }}
            />
          );
        })}
      </div>
      <p className={`mt-3 ${TEXT}`}>
        {!last
          ? !hasPause(word.text) && "Ayetin içindesin: durmadan sonraki kelimeye geç."
          : stop
            ? `Ayetin sonunda dur: ${stop}.`
            : "Ayetin sonunda dur; nasıl durulduğunu kâriden dinle."}
      </p>
      {stop && <p className={`${NOTE} text-left`}>Kaynak: {vakf.source}. Hoca kontrolü bekliyor.</p>}
      <h3 className="mt-3 text-sm font-semibold text-ink-900 dark:text-cream-100">Bu kelimeyi okutan dersler</h3>
      <ul className="mt-1 flex flex-col">
        {word.lessons.map((id) => {
          const lesson = content.lessons.find((l) => l.id === id);
          return (
            <li key={id} data-lesson={id} className={`flex items-baseline justify-between gap-3 py-1 ${TEXT}`}>
              <LessonTitle title={lesson.title} />
              <span className="shrink-0 text-xs text-ink-700/70 dark:text-cream-200/70">{STATES[stageOf(lesson)]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Verse({ content, state, pack, verseKey, onSent }) {
  const verse = useMemo(() => openVerse(pack, verseKey), [pack, verseKey]);
  const [at, setAt] = useState(0);
  const [word, setWord] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [recording, setRecording] = useState(false);
  const [source, setSource] = useState(null); // "ayet" | "kelime": son başlatılan ses; öbürü susar
  const item = useMemo(() => verseItem(verseKey), [verseKey]);
  const step = STEPS[at];
  if (!verse) return <p className={`mt-4 ${TEXT}`}>Bu ayet yüklü metin paketinde bulunamadı.</p>;
  const text = verse.words.map((w) => w.text + (w.glued ? "" : " ")).join("").trim();
  return (
    <>
      <div role="group" aria-label="Basamaklar" className="mt-2 grid grid-cols-4 gap-1">
        {STEPS.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === at}
            onClick={() => setAt(i)}
            className={`min-h-12 rounded-xl px-1 text-sm ${
              i === at ? "bg-teal-600 font-medium text-cream-50 dark:bg-gold-500 dark:text-ink-900" : "bg-teal-600/10 text-teal-700 dark:bg-white/5 dark:text-cream-100"
            }`}
          >
            {i + 1}. {name}
          </button>
        ))}
      </div>
      <p className={`mt-3 text-center ${TEXT}`}>{step.note}</p>
      <p dir="rtl" className="mt-2 text-center" data-verse={verseKey}>
        {verse.words.map((w, i) => (
          <span key={i}>
            <button
              type="button"
              data-at={i + 1}
              data-places={w.places.join()}
              aria-pressed={chosen === i}
              aria-current={word === i || undefined}
              onClick={() => setChosen(chosen === i ? null : i)}
              className={`rounded-xl ${word === i ? "bg-gold-500/30" : chosen === i ? "bg-teal-600/10 dark:bg-white/10" : ""}`}
            >
              {/* İşaretsiz kelime de aynı bileşenledir; satır yüksekliği oynamaz. */}
              <MarkedWord text={w.text} parts={w.parts} className="text-4xl" />
            </button>
            {w.glued ? "" : " "}
          </span>
        ))}
      </p>
      <p className={NOTE}>
        {verse.marked
          ? verse.places.length > 0 && "Renkli ve altı çizili yerlerde kârinin okuyuşunu dinle, aynısını yap. Kelimeye dokununca yeri ve dersleri açılır."
          : "Bu ayetin okunuş yerleri yüklü metinle eşleşmedi; işaretler gösterilmiyor."}
      </p>
      {step.alone ? (
        <div className="mt-3 flex flex-col gap-2">
          <button type="button" onClick={() => setRecording(true)} className={PRIMARY}>● Kendini kaydet</button>
          <ListenButton load={() => verseClip(verseKey)} label="Okuduktan sonra kâriden kontrol et" quiet={recording || source === "kelime"} onPlay={() => setSource("ayet")} />
        </div>
      ) : (
        <Player verseKey={verseKey} step={step} quiet={recording || source === "kelime"} onPlay={() => setSource("ayet")} onWord={setWord} />
      )}
      {chosen !== null && (
        <WordPanel key={chosen} content={content} state={state} verse={verse} verseKey={verseKey} index={chosen} quiet={recording || source === "ayet"} onPlay={() => setSource("kelime")} />
      )}
      {recording && <RecordDialog item={item} text={text} onSent={onSent} onClose={() => setRecording(false)} closeLabel="Ayete dön" />}
    </>
  );
}

/** İlk 11 surenin ayet ayet okunması. Yalnızca onaylı metin paketiyle açılır. */
export default function SurahPractice({ content, state, pack, onSent, onBack }) {
  const [surah, setSurah] = useState(null);
  const [number, setNumber] = useState(1);
  const [urls, setUrls] = useState([]);
  const count = surah && verseCount(surah);

  useEffect(() => {
    if (!surah) return;
    let cancelled = false;
    const find = () => surahAudioUrls(surah).then((list) => !cancelled && setUrls(list), () => !cancelled && setUrls([]));
    find();
    window.addEventListener("online", find);
    return () => {
      cancelled = true;
      window.removeEventListener("online", find);
    };
  }, [surah]);

  const go = (next) => {
    setNumber(next);
    window.scrollTo(0, 0);
  };
  return (
    <div className="flex min-h-full flex-col px-5 py-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => (surah ? setSurah(null) : onBack())} className={BACK}>
          ← Geri
        </button>
        <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">
          {surah ? `${getEntry(surah).name} suresi` : "İlk sureler"}
        </h1>
        <span className="w-12" />
      </div>
      {!surah ? (
        <>
          <p className={`mt-3 ${TEXT}`}>Ayeti önce dinle, sonra kâriyle birlikte, sonra onun hızında, en son kendin oku.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {SURAHS.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => {
                    setSurah(s);
                    setNumber(1);
                    setUrls([]);
                  }}
                  className={`${OUTLINE} flex w-full items-center justify-between`}
                >
                  <span>{getEntry(s).name}</span>
                  <span className="text-xs">{verseCount(s)} ayet</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="mt-1 flex items-center justify-between">
            <button type="button" disabled={number === 1} onClick={() => go(number - 1)} className={`${BACK} disabled:opacity-40`}>
              ‹ Önceki
            </button>
            <span className={TEXT}>{number}. ayet / {count}</span>
            <button type="button" disabled={number === count} onClick={() => go(number + 1)} className={`${BACK} pr-0 pl-4 disabled:opacity-40`}>
              Sonraki ›
            </button>
          </div>
          <Verse key={`${surah}:${number}`} content={content} state={state} pack={pack} verseKey={`${surah}:${number}`} onSent={onSent} />
          <p className={`mt-4 ${NOTE}`}>İşaretli yerlerin kaynağı: {PLACES_SOURCE}. Yerler hesapla bulundu; hoca kontrolü bekliyor.</p>
          {urls.length > 0 && <OfflineToggle key={surah} urls={urls} label="Surenin seslerini indir" forLesson />}
        </>
      )}
    </div>
  );
}
