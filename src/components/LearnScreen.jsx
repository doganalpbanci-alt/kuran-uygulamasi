import { useEffect, useMemo, useState } from "react";
import curriculum from "../data/mufredat.json";
import { getPackage } from "../lib/packages";
import { requestPersistence } from "../lib/backup";
import { lessonAudioUrls } from "../lib/learn/audio";
import { openContent, wordText } from "../lib/learn/content";
import { currentLesson, openCurriculum, sourceText } from "../lib/learn/curriculum";
import { isHalted, optionsFor } from "../lib/learn/lesson";
import {
  askAgain, canResume, finishStep, fitLesson, isTooSoon, nextDueDay, previewLesson, ratingFor, startLesson,
} from "../lib/learn/progress";
import { refOf, sentItem } from "../lib/learn/rules";
import { FORGOT, REMEMBERED, dateOf, dayOf } from "../lib/learn/schedule";
import { teacherStatus } from "../lib/learn/sounds";
import { verseOfId } from "../lib/learn/surahs";
import { placeName } from "../lib/learn/place";
import {
  MAX_NOTE, addReport, addSent, getReports, getSent, loadState, removeSent, saveState,
} from "../lib/learn/store";
import { isLearned, isReady } from "../lib/learn/thresholds";
import LearnStep from "./LearnStep";
import { TEACHER_CHECK } from "./LearnParts";
import { Arabic, LessonTitle } from "./LearnText";
import OfflineToggle from "./OfflineToggle";
import SurahPractice from "./SurahPractice";

const content = openCurriculum(curriculum);

const SECTION_LABELS = {
  isinma: "Isınma", yeni: "Yeni", olcum: "Ölçüm", okuma: "Okuma", anlama: "Anlama", dinleme: "Dinleme",
};
const STAGE_LABELS = {
  1: "Harfler ve harekeler", 2: "Kurallarla kelimeler", 3: "İlk sureler", 4: "Akıcı okuma ve anlama",
};
const PACK_NOTES = {
  none: "Kelime alıştırması kapalı: metin paketi yüklü değil. Paketi Ayarlar → Arapça yazımı bölümünden yükleyebilirsin.",
  missing: "Kelime alıştırması kapalı: metin paketi bu cihazda yüklü değil. Ayarlar'dan yeniden yükle.",
  outdated: "Kelime alıştırması kapalı: yüklü metin paketi bu sürümde geçerli değil. Ayarlar'dan yenisini yükle.",
  unchecked: "Kelime alıştırması kapalı: metin paketi şu an denetlenemedi. İnternete bağlanıp uygulamayı yeniden aç.",
  damaged: "Kelime alıştırması kapalı: metin paketi okunamadı. Ayarlar'dan yeniden yükle.",
};
const LOAD_NOTES = {
  repaired:
    "Öğrenme kaydının bir kısmı okunamadı. Kaydın aslı bu cihazda ayrıca saklandı ve yedeğe girer; ders okunabilen kısımla sürüyor.",
  newer: "Öğrenme kaydı uygulamanın daha yeni bir sürümüne ait. Kaydına dokunulmadı; önce uygulamayı güncelle.",
  blocked:
    "Öğrenme kaydı okunamadı ve güvenli bir kopyası alınamadı (depolama dolu ya da kapalı olabilir). Kaydına dokunulmadı; yer açıp yeniden dene.",
};
const SAVE_ERRORS = {
  changed: "Kayıt başka bir sekmede değişti. Son yanıtın yazılmadı; güncel kayıtla devam et.",
  full: "Yanıtın kaydedilemedi: depolama dolu ya da kapalı. Yer açıp yeniden dokun.",
};

const CARD = "mt-4 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15";
const NOTE = "text-xs text-ink-700/70 dark:text-cream-200/70";
const ALERT = "mt-3 text-sm text-red-600 dark:text-red-400";
const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 dark:bg-gold-500 dark:text-ink-900";
const OUTLINE =
  "min-h-12 w-full rounded-xl border border-teal-600/30 px-4 py-3 text-base text-teal-700 dark:border-cream-200/30 dark:text-cream-100";

const minutes = (sec) => `yaklaşık ${Math.max(1, Math.round(sec / 60))} dk`;
const formatDay = (day) =>
  dateOf(day).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });

function ReportDialog({ item, step, onClose }) {
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const save = () => {
    const saved = addReport({ item, step, note, content: content.version }, new Date());
    if (saved) onClose(true);
    else setFailed(true);
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={() => onClose(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hata bildir"
        className="w-full max-w-sm rounded-t-2xl bg-cream-50 p-5 shadow-lg dark:bg-ink-900 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-semibold text-ink-900 dark:text-cream-100">Hata bildir</h2>
        <p className={`mt-1 ${NOTE}`}>
          Not bu cihazda durur ve yedek dosyasına girer; başka yere gönderilmez. Öge: {item}
        </p>
        <label className="mt-3 block text-sm text-ink-900 dark:text-cream-100">
          Yanlış olan ne? (istersen boş bırak)
          <textarea
            value={note}
            maxLength={MAX_NOTE}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-xl border border-teal-600/30 bg-transparent p-3 text-base dark:border-cream-200/30"
          />
        </label>
        {failed && (
          <p role="alert" className={ALERT}>
            Bildirim kaydedilemedi: depolama ya da bildirim listesi dolu. Yedek alıp dosyayı ilet.
          </p>
        )}
        <div className="mt-3 flex flex-col gap-2">
          <button type="button" onClick={save} className={PRIMARY}>
            Kaydet
          </button>
          <button type="button" onClick={() => onClose(false)} className={OUTLINE}>
            Vazgeç
          </button>
        </div>
      </div>
    </div>
  );
}

/** Dersin seslerini önceden indirme; ses bilgisi okunamıyorsa bölüm görünmez. */
function LessonAudio({ open, steps }) {
  const [urls, setUrls] = useState([]);
  const key = steps.map((s) => s.v ?? s.i).join("|");
  useEffect(() => {
    let cancelled = false;
    lessonAudioUrls(open, steps).then(
      (list) => !cancelled && setUrls(list),
      () => !cancelled && setUrls([]),
    );
    return () => {
      cancelled = true;
    };
    // `steps` her çizimde yeni dizidir; içeriği `key` ile izleniyor.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);
  if (!urls.length) return null;
  return (
    <div className="mt-3">
      <p className={NOTE}>İnternetsiz çalışacaksan dersin kâri kayıtlarını önceden indir.</p>
      <OfflineToggle urls={urls} label="Dersin seslerini indir" forLesson />
    </div>
  );
}

export default function LearnScreen({ onBack }) {
  const [pack, setPack] = useState(null);
  const [sounds, setSounds] = useState(null); // teacherStatus()
  const [store, setStore] = useState(() => {
    const now = new Date();
    return loadState(now, dayOf(now));
  });
  const [inLesson, setInLesson] = useState(false);
  const [inSurahs, setInSurahs] = useState(false);
  // Yanıt hemen kaydedilir; ekran "Devam"a kadar yanıtlanan adımda kalır.
  const [answered, setAnswered] = useState(null); // { lesson, options, chosen }
  const [error, setError] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [notice, setNotice] = useState(null);
  // Uygulama arkadan dönünce ekran yeniden çizilir; ertesi gün dünkü hâli kalmaz.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && setNow(new Date());
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPackage("metin").then((p) => !cancelled && setPack(p));
    teacherStatus().then((s) => !cancelled && setSounds(s));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = useMemo(() => pack && openContent(content, pack.data), [pack]);
  const state = useMemo(
    () => open && sounds && store.state && fitLesson(open, store.state),
    [open, sounds, store.state],
  );

  const commit = (next) => {
    const saved = saveState(next, store.raw);
    setError(saved.error ?? null);
    if (saved.error) return false;
    setStore({ ...store, state: next, raw: saved.raw });
    setNow(new Date());
    return true;
  };

  const reload = () => {
    const time = new Date();
    setNow(time);
    setStore(loadState(time, dayOf(time)));
    setAnswered(null);
    setError(null);
  };

  const begin = (kind) => {
    const time = new Date();
    setNow(time);
    setNotice(null);
    setReporting(null); // Süresi geçen derste açık kalmış olabilir.
    requestPersistence();
    const next = startLesson(open, state, time, kind);
    if (next.lesson && (next === state || commit(next))) setInLesson(true);
  };

  const lesson = answered?.lesson ?? (inLesson && state && canResume(state, now) ? state.lesson : null);

  if (lesson) {
    const step = lesson.steps[lesson.at];
    const choice = step.k === "soru" && Boolean(open.get(step.i).text);
    const options = answered?.options ?? (choice ? optionsFor(open, state, lesson, lesson.at) : undefined);

    // Kuralın sorusunda hangi kelimenin yanlış olduğu adresiyle yazılır.
    const reported =
      step.k === "soru" && open.get(step.i).type === "kural"
        ? `${step.i} ${refOf(open.get(step.i), step)}`
        : (step.i ?? step.v);

    const handleDone = (answer, shownMs) => {
      const time = new Date();
      // Ders ekranda açıkken süresi geçtiyse yanıt eski güne yazılmaz; özete dönülür.
      if (!canResume(state, time)) {
        setNow(time);
        setInLesson(false);
        setReporting(null);
      } else if (!answer) {
        commit(finishStep(open, state, time, null, shownMs));
      } else if (!answer.chosen) {
        commit(finishStep(open, state, time, answer, shownMs));
      } else {
        const { chosen, right, ms } = answer;
        // Kural sorusunda kelime önce okunur; süre yanıtın hızı değildir.
        const rating = choice ? ratingFor(right, ms) : right ? REMEMBERED : FORGOT;
        if (commit(finishStep(open, state, time, { rating, ms, options, chosen }, shownMs))) {
          setAnswered({ lesson, options, chosen });
        }
      }
    };

    return (
      <div className="mx-auto flex h-svh w-full max-w-md flex-col px-5 pt-3 pb-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setInLesson(false);
              setAnswered(null);
            }}
            className="min-h-11 pr-4 text-sm text-teal-700 dark:text-gold-500"
          >
            ← Ara ver
          </button>
          <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">
            {SECTION_LABELS[step.b]}
          </h1>
          <button
            type="button"
            onClick={() => setReporting({ item: reported, step: step.k })}
            className="min-h-11 pl-4 text-sm text-teal-700 dark:text-gold-500"
          >
            ⚑ Hata bildir
          </button>
        </div>
        <div className="mt-1 flex items-center gap-3">
          <progress
            value={lesson.at}
            max={lesson.steps.length}
            aria-label="Ders ilerlemesi"
            className="h-2 flex-1 overflow-hidden rounded-full bg-teal-600/10 dark:bg-white/10 [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-teal-600 dark:[&::-webkit-progress-value]:bg-gold-500"
          />
          <span className={NOTE}>
            {lesson.at + 1} / {lesson.steps.length}
          </span>
        </div>
        {error && (
          <div role="alert" className={ALERT}>
            {SAVE_ERRORS[error]}
            {error === "changed" && (
              <button type="button" onClick={reload} className={`${OUTLINE} mt-2`}>
                Güncel kaydı aç
              </button>
            )}
          </div>
        )}
        {notice && (
          <p role="status" className="mt-2 text-center text-sm text-teal-700 dark:text-gold-500">
            {notice}
          </p>
        )}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <LearnStep
            key={`${lesson.touched}/${lesson.at}/${step.i ?? step.v}`}
            content={content}
            open={open}
            pack={pack.data}
            sounds={sounds.ready}
            onSent={(id) => addSent(id, dayOf(new Date()))}
            step={step}
            options={options}
            feedback={answered}
            paused={reporting !== null}
            onDone={(answer, shownMs) => {
              setNotice(null);
              handleDone(answer, shownMs);
            }}
            onNext={() => setAnswered(null)}
          />
        </div>
        {reporting && (
          <ReportDialog
            {...reporting}
            onClose={(saved) => {
              setReporting(null);
              if (saved) setNotice("Bildirimin kaydedildi; yedek dosyasına girer.");
            }}
          />
        )}
      </div>
    );
  }

  if (inSurahs && state && pack.state === "ready") {
    return (
      <SurahPractice
        content={content}
        state={state}
        pack={pack.data}
        onSent={(id) => addSent(id, dayOf(new Date()))}
        onBack={() => setInSurahs(false)}
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col px-5 py-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 pr-4 text-sm text-teal-700 dark:text-gold-500"
        >
          ← Geri
        </button>
        <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">Öğren</h1>
        <span className="rounded-full bg-gold-500/20 px-2 py-0.5 text-xs text-ink-900 dark:text-cream-100">
          deneme
        </span>
      </div>
      {LOAD_NOTES[store.status] && (
        <p role="alert" className={ALERT}>
          {LOAD_NOTES[store.status]}
        </p>
      )}
      {error && (
        <div role="alert" className={ALERT}>
          {error === "full" ? "Ders başlatılamadı: depolama dolu ya da kapalı." : SAVE_ERRORS.changed}
          {error === "changed" && (
            <button type="button" onClick={reload} className={`${OUTLINE} mt-2`}>
              Güncel kaydı aç
            </button>
          )}
        </div>
      )}
      {state && (
        <Overview
          open={open}
          state={state}
          now={now}
          pack={pack}
          sounds={sounds}
          onBegin={begin}
          onSurahs={() => {
            setInSurahs(true);
            window.scrollTo(0, 0);
          }}
          onAskAgain={(id) => commit(askAgain(state, id, new Date()))}
        />
      )}
    </div>
  );
}

const soundNote = ({ ready, waiting, missing }) => {
  const where = "Ayarlar → Öğren sesleri";
  if (missing.length) {
    return `Hoca kaydının onayladığın ${missing.length} satırı bu cihazda yok; aynı dosyayı ${where} bölümünden yeniden yükle.`;
  }
  const pending = waiting.length
    ? `${waiting.length} satır hoca onayı bekliyor; derste henüz çalmaz.`
    : "";
  if (!ready.size && pending) return `${pending} Hoca onayı: ${where}.`;
  if (!ready.size) return `Hoca kaydı yüklenmedi; harf ve hece adımları sessiz. Kayıt gelince ${where} bölümünden ekle.`;
  return `112 harf ve hece sesinden ${ready.size} tanesi hazır. ${pending}`.trim();
};

/** Hocaya gönderilen kayıtlar: "tekrar çalış" denen öge yeniden sorulur. */
function SentList({ open, pack, onAskAgain }) {
  const [list, setList] = useState(getSent);
  const [message, setMessage] = useState(null);
  const close = (id, again) => {
    const verse = verseOfId(id);
    if (again && !verse && !onAskAgain(sentItem(open, id).asked)) return; // Kaydedilemedi; hata üstte yazar.
    removeSent(id);
    setList(getSent());
    setMessage(!again ? "Listeden çıkarıldı." : verse ? `${placeName(...verse.split(":"))}: İlk sureler bölümünden yeniden çalış.` : "Sıradaki derste yeniden sorulacak.");
  };
  const shown = list.filter(({ id }) => verseOfId(id) || sentItem(open, id));
  if (!shown.length && !message) return null;
  return (
    <section className={CARD}>
      <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">Hocaya gönderdiklerin</h2>
      {shown.length > 0 && <p className={`mt-1 ${NOTE}`}>Hoca yanıt verince ne dediğini işaretle.</p>}
      <ul className="mt-2 flex flex-col gap-3">
        {shown.map(({ id, day }) => {
          const verse = verseOfId(id);
          const item = verse ? null : sentItem(open, id).item;
          const text = item && (item.text ?? (pack && wordText(pack, item.ref)));
          return (
            <li key={id}>
              <p className="flex items-center justify-between text-sm text-ink-900 dark:text-cream-100">
                {verse ? placeName(...verse.split(":")) : text ? <Arabic className="text-3xl">{text}</Arabic> : `Kelime ${item.ref}`}
                <span className={NOTE}>{formatDay(day)}</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => close(id, true)} className={OUTLINE}>
                  “Tekrar çalış” dedi
                </button>
                <button type="button" onClick={() => close(id, false)} className={OUTLINE}>
                  “Doğru” dedi
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {message && (
        <p role="status" className="mt-2 text-sm text-teal-700 dark:text-gold-500">
          {message}
        </p>
      )}
    </section>
  );
}

/** Dersten önceki ve sonraki özet. */
function Overview({ open, state, now, pack, sounds, onBegin, onSurahs, onAskAgain }) {
  const today = dayOf(now);
  const resumable = canResume(state, now);
  const daily = resumable ? null : previewLesson(open, state, now, "gunluk");
  const short = resumable ? null : previewLesson(open, state, now, "kisa");
  const steps = resumable ? state.lesson.steps.slice(state.lesson.at) : (daily?.steps ?? []);
  const records = Object.values(state.items);
  const next = nextDueDay(open, state);
  const tomorrow = dateOf(today + 1);
  tomorrow.setHours(20); // Geç biten dersin ardındaki bekleme süresi geçmiş olsun.
  const hasTomorrow = !resumable && !daily && previewLesson(open, state, tomorrow, "gunluk") !== null;
  const reports = getReports().length;
  const doneToday = state.last && dayOf(new Date(state.last.end)) === today;
  const topic = currentLesson(open, content, (id) => isReady(state.items[id]));
  const rule = topic && open.items.find((it) => it.type === "kural" && topic.parts.includes(it.part));
  const sections = [...new Set(steps.map((s) => SECTION_LABELS[s.b]))].join(" · ");

  return (
    <>
      <section className={CARD}>
        <h2 className="text-lg font-semibold text-ink-900 dark:text-cream-100">
          {resumable
            ? "Yarıda kalan dersin var"
            : daily
              ? state.newDay === today
                ? "Bugün için kalan tekrarlar"
                : "Bugünkü ders"
              : short
                ? "Bugün için kalan tekrarlar"
                : "Bugünlük bitti"}
        </h2>
        {doneToday && !resumable && (
          <p role="status" className="mt-1 text-sm text-ink-900 dark:text-cream-100">
            Son ders: {state.last.n} sorunun {state.last.ok} tanesi doğru
            {state.last.neu > 0 && `, ${state.last.neu} yeni öge`}.
          </p>
        )}
        {steps.length > 0 && <p className={`mt-1 ${NOTE}`}>{sections}</p>}
        {!resumable && !daily && !short && next !== null && (
          <p className="mt-1 text-sm text-ink-900 dark:text-cream-100">
            {isTooSoon(state, now)
              ? "Yeni günün dersi birkaç saat sonra hazır olacak."
              : hasTomorrow
                ? "Yarın yeni dersin hazır olacak."
                : `Sıradaki tekrar: ${formatDay(Math.max(next, today + 1))}.`}
          </p>
        )}
        {!resumable && isHalted(open, state, today) && (
          <p className={`mt-2 ${NOTE}`}>
            Biriken tekrar günlere yayıldı; azalana kadar yeni konu gelmeyecek.
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {resumable && (
            <button type="button" onClick={() => onBegin(state.lesson.kind)} className={PRIMARY}>
              Derse devam et ({state.lesson.at + 1} / {state.lesson.steps.length})
            </button>
          )}
          {daily && (
            <button type="button" onClick={() => onBegin("gunluk")} className={PRIMARY}>
              Derse başla ({minutes(daily.sec)})
            </button>
          )}
          {short && (!daily || short.sec < daily.sec) && (
            <button type="button" onClick={() => onBegin("kisa")} className={OUTLINE}>
              Kısa ders, yalnızca tekrar ({minutes(short.sec)})
            </button>
          )}
        </div>
        {/* Dersin tamamı: liste ders ilerledikçe değişmesin, süren indirme görünsün. */}
        <LessonAudio open={open} steps={resumable ? state.lesson.steps : steps} />
      </section>

      <section className={CARD}>
        <h2 className="text-base font-semibold text-ink-900 dark:text-cream-100">İlk sureler</h2>
        {pack.state === "ready" ? (
          <>
            <p className="mt-1 text-sm text-ink-900 dark:text-cream-100">
              Fâtiha ve son on sureyi kârinin arkasından, sonra kendi başına oku.
            </p>
            <button type="button" onClick={onSurahs} className={`${OUTLINE} mt-3`}>
              Sure oku
            </button>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-900 dark:text-cream-100">
            Sure okuma kapalı: ayetler yalnızca onaylı metin paketiyle gösterilir.
          </p>
        )}
      </section>

      <SentList open={open} pack={pack.data} onAskAgain={onAskAgain} />

      {topic && (
        <section className={CARD}>
          <p className={NOTE}>Sıradaki konu</p>
          <h2 className="text-base font-semibold text-ink-900 dark:text-cream-100">
            <LessonTitle title={topic.title} />
          </h2>
          <p className="mt-1 text-sm text-ink-900 dark:text-cream-100">{topic.body ?? rule.body}</p>
          {topic.hoca && <p className={`mt-2 ${NOTE}`}>⚑ {TEACHER_CHECK}</p>}
          <p className={`mt-2 ${NOTE}`}>Kaynak: {sourceText(content, topic.source)}</p>
        </section>
      )}

      <section className={CARD}>
        <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">
          {state.stage}. basamak: {STAGE_LABELS[state.stage]}
        </h2>
        <p className="mt-1 text-sm text-ink-900 dark:text-cream-100">
          {records.length} öge çalışılıyor, {records.filter(isLearned).length} öge öğrenildi.
        </p>
        <p className={`mt-2 ${NOTE}`}>
          Deneme: 28 harf, üç hareke ve {open.items.filter((it) => it.type === "kural").length} okuma kuralı. {soundNote(sounds)}
        </p>
        {pack.state !== "ready" && (
          <p className="mt-2 text-sm text-ink-900 dark:text-cream-100">
            {PACK_NOTES[pack.state]} 2. ve 3. basamaktaki okuma kuralları da
            paketsiz açılmaz.
          </p>
        )}
        {open.rejected.length > 0 && (
          <p className={`mt-2 ${NOTE}`}>
            {open.rejected.length} kelime ya da kural, paketteki yazımı öğretilen işaretlerin dışına çıktığı için gizlendi.
          </p>
        )}
        {reports > 0 && (
          <p className={`mt-2 ${NOTE}`}>
            {reports} hata bildirimin var. Ayarlar → Yedekle ile alınan dosyada bulunur.
          </p>
        )}
      </section>
    </>
  );
}
