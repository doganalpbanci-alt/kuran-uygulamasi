import { useEffect, useState } from "react";
import { parseRef, wordText } from "../lib/learn/content";
import { passNote, ruleInfo, sharedLetterNote } from "../lib/learn/curriculum";
import { placeName } from "../lib/learn/place";
import { introExamples, markedInSpan, refOf, ruleOfWord, ruleQuestion, spanOf, spanSize } from "../lib/learn/rules";
import { FORGOT, HARD, REMEMBERED } from "../lib/learn/schedule";
import { analyze, echoLetters, stopEcho } from "../lib/learn/syllables";
import { NOTE, OUTLINE, PRIMARY, RecordButton, TEACHER_CHECK, WordSound } from "./LearnParts";
import { Arabic } from "./LearnText";
import MarkedWord from "./MarkedWord";

const TEXT = "text-center text-sm text-ink-900 dark:text-cream-100";
const SMALL = "text-center text-xs text-ink-700/70 dark:text-cream-200/70";

/** İçerik ekrana sığmazsa kayar; sonraki adımın düğmesi hep görünür. */
const FOOTER = "sticky bottom-0 bg-cream-50 pt-3 dark:bg-[#14211c]";

/** Kuralın müfredattaki açıklaması ve kaynağı. */
function RuleText({ info }) {
  return (
    <div className="flex flex-col gap-1">
      <p className={TEXT}>{info.body}</p>
      <p className={SMALL}>Kaynak: {info.source}</p>
      {info.hoca && <p className={SMALL}>⚑ {TEACHER_CHECK}</p>}
    </div>
  );
}

/** Bölümün metni; asıl kelimenin yanındaki kelimeler soluktur. */
function Span({ span, className }) {
  const parts = [
    [span.text.slice(0, span.start), true],
    [span.text.slice(span.start, span.end), false],
    [span.text.slice(span.end), true],
  ].filter(([text]) => text);
  return (
    <Arabic className={className}>
      {parts.map(([text, beside], i) => (
        <span key={i} className={beside ? "opacity-60" : undefined}>{text}</span>
      ))}
    </Arabic>
  );
}
const BESIDE = "Soluk yazılan, yanındaki kelimedir; birlikte oku.";
const SIZES = ["text-7xl", "text-6xl", "text-5xl", "text-4xl", "text-3xl", "text-2xl", "text-xl"];
const sizeOf = (span, big) => SIZES[spanSize(span, big)];

/** Kuralın tanıtımı: açıklama ve işaretin vurgulandığı örnek kelimeler. */
export function RuleIntro({ content, pack, item, onDone, locked }) {
  const info = ruleInfo(content, item);
  const [playing, setPlaying] = useState(null);
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <p className={NOTE}>Yeni kural</p>
        <h2 className="text-center text-xl font-semibold text-ink-900 dark:text-cream-100">{info.title}</h2>
        <RuleText info={info} />
        <ul className="flex w-full flex-col gap-2">
          {introExamples(item).map((ref) => {
            const span = spanOf(item, ref, pack);
            const wide = span.from < span.to;
            return (
              <li key={ref} className={wide ? "flex flex-col-reverse gap-1" : "grid grid-cols-2 items-center gap-3"}>
                <WordSound
                  clip={span.clip}
                  label="Dinle"
                  quiet={playing !== null && playing !== ref}
                  onPlay={() => setPlaying(ref)}
                />
                <span className="text-center">
                  <MarkedWord text={span.text} parts={markedInSpan(item, span)} className={wide ? sizeOf(span, false) : "text-5xl"} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className={FOOTER}>
        <button type="button" disabled={locked} onClick={() => onDone()} className={PRIMARY}>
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

const COLUMNS = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-3", 6: "grid-cols-3" };

function Options({ question, feedback, locked, onAnswer }) {
  const columns = question.options.length === 4 && question.options[0].label ? "grid-cols-2" : COLUMNS[question.options.length];
  return (
    <div dir={question.options[0].text ? "rtl" : "ltr"} className={`mt-2 grid gap-2 ${columns ?? "grid-cols-4"}`}>
      {question.options.map(({ id, label, text }) => {
        const mark = !feedback ? "" : id === question.answer ? "✓" : id === feedback.chosen ? "✗" : "";
        return (
          <button
            key={id}
            type="button"
            data-option={id}
            disabled={locked || Boolean(feedback)}
            onClick={() => onAnswer(id, id === question.answer)}
            className={`relative min-h-16 rounded-2xl border ${
              mark === "✓"
                ? "border-2 border-teal-600 bg-teal-600/10 dark:border-gold-500 dark:bg-gold-500/10"
                : mark === "✗"
                  ? "border-2 border-dashed border-red-600 dark:border-red-400"
                  : "border-teal-600/20 bg-white/60 dark:border-cream-200/20 dark:bg-white/5"
            }`}
          >
            {text ? (
              <span className="inline-block pb-3">
                <Arabic className="text-3xl">{text}</Arabic>
              </span>
            ) : (
              <span dir="ltr" className="text-base text-ink-900 dark:text-cream-100">{label}</span>
            )}
            {mark && <span className="absolute start-2 top-1 text-base text-ink-900 dark:text-cream-100">{mark}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Okuma kelimesi ve kural sorusu. Öğrenci önce kendi okur (ya da soruyu yanıtlar);
 * heceler, kâri sesi ve kural ancak ondan sonra açılır. Yanıtı işaretlerden kesin
 * hesaplanamayan kelimede seçenek sorulmaz, kullanıcı kendi okuyuşunu değerlendirir.
 */
export function Reading({
  content, pack, item, step, feedback, recording, onRate, onAnswer, onNext, onRecord, locked: entering,
}) {
  const [checked, setChecked] = useState(false);
  const ref = refOf(item, step);
  const text = wordText(pack, ref);
  const span = spanOf(item, ref, pack);
  const { surah, verse } = parseRef(ref);
  const info = item.type === "kural" ? ruleInfo(content, item) : null;
  const why = info && ruleInfo(content, content.items.find((it) => it.id === ruleOfWord(item, ref)));
  const question = info && ruleQuestion(item, text, span);
  const open = question ? Boolean(feedback) : checked;
  // Açılan düğmeler aynı yere gelir; çift dokunuş onlara basmış sayılmasın.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setSettled(true), 400);
    return () => clearTimeout(timer);
  }, [open]);
  const locked = entering || (open && !settled);
  // Hurûf-ı mukattaa kelime değildir; harfler adlarıyla okunur, hecelenmez.
  const letters = /mukattaa$/.test(item.part);
  // Durma dersinde kelimenin sonu değişir; geçerek okuyuşun heceleri yanıltırdı.
  const stopping = /vakf$/.test(item.part);
  const syllables = letters || stopping ? undefined : analyze(span.text)?.syllables;
  const shared = syllables?.some((s, i) => i > 0 && s.from === syllables[i - 1].to);
  // Şedde dersinde aynı cümle kuralın metninde zaten yazar.
  const sharedNote = open && shared && item.id !== "kural-sedde" ? sharedLetterNote(content) : null;
  const echoes = [...new Set([...echoLetters(text), ...(stopping ? [stopEcho(text)].filter(Boolean) : [])])];
  const right = feedback && feedback.chosen === question?.answer;

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        {/* Başlığın ikinci yarısı yanıtı söyleyebilir ("lâm okunmaz"); yanıtlanınca açılır. */}
        {info && <p className={NOTE}>{question ? (open ? why.title : info.title.split(":")[0]) : info.title}</p>}
        <p className={info ? "text-center text-base text-ink-900 dark:text-cream-100" : NOTE}>
          {info ? info.ask : "Kelimeyi sesli oku, sonra kontrol et"}
        </p>
        {open && syllables ? (
          <MarkedWord text={span.text} parts={syllables} syllables className={sizeOf(span)} />
        ) : (
          <span className="pb-6">
            <Span span={span} className={sizeOf(span)} />
          </span>
        )}
        {span.from < span.to && !(open && syllables) && <p className={NOTE}>{BESIDE}</p>}
        <p className={NOTE}>{placeName(surah, verse)}</p>
      </div>
      {question && (
        <>
          <p role="status" className="min-h-7 text-center text-base font-medium text-ink-900 dark:text-cream-100">
            {feedback && (right ? "✓ Doğru" : "✗ Yanlış. Doğrusu ✓ işaretli.")}
          </p>
          <Options question={question} feedback={feedback} locked={locked} onAnswer={onAnswer} />
        </>
      )}
      {open && (
        <div className="mt-3 flex flex-col gap-2">
          <p className={NOTE}>
            {syllables
              ? syllables.length > 1
                ? `Her renk ve çizgi bir hece: ${syllables.length} hece.`
                : "Tek hece."
              : letters
                ? "Bunlar bir kelimenin heceleri değildir; okunuşunu kâriden dinle."
                : stopping
                  ? "Durunca kelimenin sonu değişir; okunuşunu kâriden dinle."
                : "Bu bölümün heceleri kesin hesaplanamadı; bütün gösteriliyor."}
          </p>
          {syllables && span.stop && (
            <p className={SMALL}>Heceler durmadan okuyuşa göredir; kâri sonunda durduysa son ses değişir.</p>
          )}
          {syllables?.some((s) => s.nun) && item.id !== "kural-tenvin-gecis" && (
            <p className={SMALL}>
              {passNote(content).text} (Kaynak: {passNote(content).source})
            </p>
          )}
          {sharedNote && (
            <p className={SMALL}>
              {sharedNote.text} (Kaynak: {sharedNote.source})
            </p>
          )}
          <WordSound clip={span.clip} label="Kâriden dinle" quiet={recording} />
          {echoes.length > 0 && (
            <p className={TEXT}>
              Cezimli <Arabic className="text-2xl">{echoes.join(" ")}</Arabic>: bu sesi kâriden dinleyip aynısını yap.
            </p>
          )}
          {info && <RuleText info={why} />}
        </div>
      )}
      {(open || !question) && (
        <div className="mt-3">
          <RecordButton locked={locked} onRecord={() => onRecord(open)} />
        </div>
      )}
      <div className={FOOTER}>
        {question ? (
          open && (
            <button type="button" disabled={locked} onClick={onNext} className={PRIMARY}>
              Devam
            </button>
          )
        ) : open ? (
          <div className="grid grid-cols-3 gap-2">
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
        ) : (
          <button type="button" disabled={locked} onClick={() => setChecked(true)} className={PRIMARY}>
            Kontrol et
          </button>
        )}
      </div>
    </>
  );
}
