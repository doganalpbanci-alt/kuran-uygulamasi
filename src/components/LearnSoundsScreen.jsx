import { useEffect, useRef, useState } from "react";
import { requestPersistence } from "../lib/backup";
import { downloadFile, shareFile } from "../lib/download";
import { dayOf } from "../lib/learn/schedule";
import {
  RATE, SoundError, answerReview, approveRow, buildReview, cancelSent, closeFile, countTakes, deleteTakes, deleteTeacherSounds, dropOwnFile, editFile, fileOfRow, heardOf,
  importFile, loadSounds, markSent, openFile, rejectRow, rowView, rowsToSend, teacherStatus, toggleWrong,
} from "../lib/learn/sounds";
import { ROW_COUNT, ROW_NUMBERS, cutRange, cutWav, edits, quietestPoint, rowItems } from "../lib/learn/teacher";
import { useSoundPlayer } from "../hooks/useSoundPlayer";
import { Arabic } from "./LearnText";

const CARD = "mt-4 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15";
const TEXT = "text-sm text-ink-900 dark:text-cream-100";
const NOTE = "text-xs text-ink-700/70 dark:text-cream-200/70";
const ALERT = "mt-3 text-sm text-red-600 dark:text-red-400";
const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 disabled:opacity-50 dark:bg-gold-500 dark:text-ink-900";
const OUTLINE =
  "min-h-12 w-full rounded-xl border border-teal-600/30 px-3 py-2 text-base text-teal-700 disabled:opacity-50 dark:border-cream-200/30 dark:text-cream-100";
const COLUMNS = ["Harfin adı", "Üstün", "Esre", "Ötre"];
const AUDIO_TYPES = "audio/*,.m4a,.mp3,.wav,.aac,.ogg,.opus,.amr,.3gp";
const WINDOW = 8;

/** Soru eki sayının okunuşuna uyar: "7 mi", "3 mü", "9 mu", "6 mı". */
const asks = (n) => `${n} ${n % 10 ? { 3: "mü", 4: "mü", 6: "mı", 9: "mu" }[n % 10] ?? "mi" : n === 10 ? "mu" : "mi"}`;

/** Satırın dört yazılışı; öge kimliğindeki kodlardan kurulur. */
const rowTexts = (row) =>
  rowItems(row).map((id) => String.fromCodePoint(...id.split("-").slice(1).map((c) => parseInt(c, 16))));

const errorText = (err) => (err instanceof SoundError ? err.message : "Bir sorun oluştu. Yeniden dene.");

const stateOf = (data, row, missing = []) => {
  // Onay başka kayıttansa (yeni kayıt yüklendi) satır yeniden kontrol bekler.
  if (data.rows[row]?.file === fileOfRow(data, row)) {
    if (missing.includes(row)) return "sessiz";
    return data.rows[row].by === "hoca" ? "onayli" : "hocada";
  }
  const view = rowView(data, row);
  // Hocaya gönderilen kuşkulu satır; gönderildikten sonra değiştiyse artık beklenmez.
  const sent = data.sent?.rows[row];
  if (sent && view?.at && !view.refused) {
    const now = heardOf(view);
    if (now.file === sent.file && String(now.cut) === String(sent.cut)) return "hocada";
  }
  return !view || view.state === "eksik" ? "eksik" : "bekliyor";
};
const STATES = {
  onayli: ["✓", "hoca onayladı"],
  hocada: ["…", "hoca onayı bekliyor"],
  sessiz: ["⌀", "onaylı ama sesi bu cihazda yok"],
  bekliyor: ["?", "kontrol bekliyor"],
  eksik: ["!", "eksik"],
};
/** Hocanın bu kayıtta henüz bakmadığı, yeri kesin satır. */
const teacherPending = (data, row) => {
  const view = rowView(data, row);
  const approval = data.rows[row];
  return Boolean(view?.at) && !view.refused && (view.state !== "eksik" || view.suspect) && !(approval?.by === "hoca" && approval.file === view.id);
};
const nextWaiting = (data, from = 0) =>
  [...ROW_NUMBERS.slice(from), ...ROW_NUMBERS.slice(0, from)].find((n) => stateOf(data, n) === "bekliyor") ?? null;

function FileButton({ label, busy, onFile, name, primary }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" disabled={busy} onClick={() => ref.current.click()} className={primary ? PRIMARY : OUTLINE}>
        {busy ? "Kayıt açılıyor ve bölünüyor…" : label}
      </button>
      <input
        ref={ref}
        type="file"
        accept={AUDIO_TYPES}
        aria-label={name}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = ""; // Aynı dosya yeniden seçilebilsin.
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** Bir satırın dinlenip onaylanması. */
function RowCheck({ data, row, byTeacher, onApproved, onRejected, onFix }) {
  const view = rowView(data, row);
  const approval = data.rows[row]?.file === view.id ? data.rows[row] : null;
  const { play, stop, playing } = useSoundPlayer();
  const [samples, setSamples] = useState(undefined);
  const [heard, setHeard] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const hasNext = Boolean(view.next);

  const listen = async (from = samples) => {
    setError(null);
    const spans = hasNext && !byTeacher ? [...view.at, view.next] : view.at;
    const result = await play(spans.map((span) => cutWav(from, RATE, cutRange(view.file.sounds, span, view.file.ms))));
    if (result === "done") setHeard(true);
    if (result === "failed") setError("Ses çalınamadı. Dinle düğmesine yeniden dokun.");
  };

  useEffect(() => {
    let cancelled = false;
    openFile(view.id).then(
      (found) => {
        if (cancelled) return;
        setSamples(found);
        if (found) listen(found);
      },
      () => !cancelled && setSamples(null),
    );
    return () => {
      cancelled = true;
    };
    // Her satır kendi bileşenini kurar.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = async (run) => {
    stop();
    setBusy(true);
    try {
      await run();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  const approve = () =>
    act(async () => onApproved(await approveRow(row, byTeacher ? "hoca" : "ben", dayOf(new Date()), heardOf(view))));
  const reject = () => act(async () => onRejected(await rejectRow(row, byTeacher ? heardOf(view) : null)));
  // "Hayır" denen satırın onayı hemen kalkar; düzeltme yarıda kalsa da derste çalınmaz.
  const fix = () => act(async () => onFix(approval ? await rejectRow(row) : data));

  const status =
    playing === 0 ? "Numara söyleniyor" : playing === 5 ? "Sonraki numara söyleniyor" : playing > 0 ? `${playing}. ses` : "";

  return (
    <section className={CARD}>
      <h2 className="text-lg font-semibold text-ink-900 dark:text-cream-100">Satır {row}</h2>
      {approval && (
        <p className={`mt-1 ${NOTE}`}>{approval.by === "hoca" ? "Hoca onayladı; derste çalar." : "Hoca onayı bekliyor; derste henüz çalmaz."}</p>
      )}
      {!approval && data.rows[row] && (
        <p className={`mt-1 ${NOTE}`}>Önceki kaydın onayı sürüyor. Bu kaydı onaylarsan onun yerine geçer; derste yine hoca onayından sonra çalar.</p>
      )}
      <div className="mt-2 grid grid-cols-4 gap-2">
        {rowTexts(row).map((text, i) => (
          <div
            key={COLUMNS[i]}
            className={`flex flex-col items-center rounded-xl border pb-1 ${
              playing === i + 1 ? "border-2 border-teal-600 bg-teal-600/10 dark:border-gold-500" : "border-teal-600/20 dark:border-cream-200/20"
            }`}
          >
            <Arabic className="text-4xl">{text}</Arabic>
            <span className={NOTE}>{COLUMNS[i]}</span>
          </div>
        ))}
      </div>
      <p role="status" className={`mt-2 min-h-5 text-center ${TEXT}`}>{status}</p>
      {samples === null ? (
        <p role="alert" className={ALERT}>Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.</p>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          <button
            type="button"
            disabled={!samples}
            onClick={() => (playing >= 0 ? stop() : listen())}
            className={OUTLINE}
          >
            {!samples ? "Kayıt açılıyor…" : playing >= 0 ? "■ Durdur" : heard ? "▶ Yeniden dinle" : "▶ Dinle"}
          </button>
          <p className={`mt-1 text-center ${TEXT}`}>
            {byTeacher ? (
              "Dört ses, yukarıda yazılanlarla aynı ve doğru mu?"
            ) : (
              <>
                <b>Duyduğun numara {asks(row)}?</b>
                <br />
                {hasNext
                  ? `Numaradan sonra dört ayrı ses, en sonda da ${row + 1} numarası gelmeli. Numaraya başka ses bitişikse “Hayır” de.`
                  : "Numaradan sonra dört ayrı ses gelmeli ve kayıt bitmeli. Numaraya başka ses bitişikse “Hayır” de."}
              </>
            )}
          </p>
          <button type="button" disabled={!heard || busy} onClick={approve} className={PRIMARY}>
            {byTeacher ? "Evet, doğru" : `Evet, ${row}`}
          </button>
          <button type="button" disabled={!samples || busy} onClick={byTeacher ? reject : fix} className={OUTLINE}>
            {byTeacher ? "Hayır, kullanılmasın" : "Hayır, düzelt"}
          </button>
          {approval && !byTeacher && (
            <button type="button" disabled={busy} onClick={reject} className={OUTLINE}>
              Onayı kaldır
            </button>
          )}
        </div>
      )}
      {error && <p role="alert" className={ALERT}>{error}</p>}
    </section>
  );
}

const clock = (ms) => `${Math.floor(ms / 60_000)}:${((ms % 60_000) / 1000).toFixed(1).padStart(4, "0").replace(".", ",")}`;

/** Satırın yerini ve seslerin sınırlarını elle düzeltme. */
function RowFix({ data, row, onData, onCheck, onFile, busy }) {
  const view = rowView(data, row);
  const { play, stop, playing } = useSoundPlayer();
  const [samples, setSamples] = useState(undefined);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [heard, setHeard] = useState(() => new Set());
  const file = view?.file;
  const count = file?.sounds.length ?? 0;
  const guess = view?.first ?? Math.round((row - 1) * 5 * (count / (ROW_COUNT * 5)));
  const [from, setFrom] = useState(Math.max(0, Math.min(guess - 1, count - WINDOW)));

  const fileId = view?.id;
  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    openFile(fileId).then((s) => !cancelled && setSamples(s), () => !cancelled && setSamples(null));
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  const edit = (change) => {
    stop();
    try {
      onData(editFile(view.id, change));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  };
  /** Sesleri değiştiren düzeltmeden sonra önceki dinlemeler sayılmaz. */
  const reshape = (change) => {
    edit(change);
    setHeard(new Set());
  };
  const tap = async (k) => {
    setSelected(k);
    setError(null);
    const result = await play([cutWav(samples, RATE, cutRange(file.sounds, file.sounds[k], file.ms))]);
    if (result === "done") setHeard((old) => new Set(old).add(k));
    if (result === "failed") setError("Ses çalınamadı. Yeniden dokun.");
  };

  const upload = (
    <FileButton
      label={`${row}. satırı ayrı dosyadan yükle`}
      name={`${row}. satırın dosyasını seç`}
      busy={busy}
      onFile={(f) => onFile(f, row)}
    />
  );
  if (!view) return <section className={CARD}>{upload}</section>;

  const numberOf = (k) => Object.entries(file.starts).find(([, i]) => i === k)?.[0];
  const five = view.first === null ? [] : [0, 1, 2, 3, 4].map((i) => view.first + i);
  const allHeard = five.every((k) => heard.has(k));
  const sound = selected !== null && selected < count ? file.sounds[selected] : null;
  const isOwn = file.only !== null;
  const summary = view.refused
    ? "Hoca bu satırın sesini doğru bulmadı; derste çalınmaz. Satırı yeniden okuyup ayrı dosya olarak göndermesini iste."
    : view.suspect
      ? `Seslerden birinin uzunluğu olağandışı ya da içinde duraklama var: bir ses atlanmış ya da iki ses bitişik okunmuş olabilir. ${isOwn ? "" : `Önce ${row}${row < ROW_COUNT ? ` ve ${row + 1}` : ""} numarasının yerini dinleyip işaretle. `}Yer doğruysa bunu yalnızca hoca ayırt edebilir; “Hocam” seçiliyken o onaylasın ya da satırı ayrı dosya olarak yeniden okusun.`
    : view.state !== "eksik"
      ? "Bu satırda beş ses var. Şimdi dinleyip numarasını onayla."
      : view.at
        ? "Beş ses var ama uzunlukları ya da araları olağandışı. Beşini de tek tek dinle; numara ve dört ayrı sesse onaya geç."
        : isOwn
          ? `Dosyada ${count} ses bulundu; tam beş olmalı: numara ve dört ses.`
          : view.first === null
            ? `Kayıtta ${count} ses bulundu (beklenen ${ROW_COUNT * 5}). ${row} numarasının söylendiği sesi bulup işaretle.`
            : `Bu satırda beş ses bulunamadı. ${row}${row < ROW_COUNT ? ` ve ${row + 1}` : ""} numarasının söylendiği sesi işaretle; ses eksikse satırı ayrı dosyadan yükle.`;

  return (
    <section className={CARD}>
      <h2 className="text-lg font-semibold text-ink-900 dark:text-cream-100">Satır {row}: elle düzelt</h2>
      <p role="status" className={`mt-1 ${TEXT}`}>{summary}</p>
      {samples === null && (
        <p role="alert" className={ALERT}>Kayıt bu cihazda yok. Aynı dosyayı yeniden yükle.</p>
      )}
      {samples && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" disabled={from === 0} onClick={() => setFrom(Math.max(0, from - WINDOW))} className={OUTLINE}>
              ↑ Öncekiler
            </button>
            <button
              type="button"
              disabled={from + WINDOW >= count}
              onClick={() => setFrom(Math.min(count - 1, from + WINDOW))}
              className={OUTLINE}
            >
              ↓ Sonrakiler
            </button>
          </div>
          <ol className="mt-2 flex flex-col gap-1">
            {file.sounds.slice(from, from + WINDOW).map(([s, e], i) => {
              const k = from + i;
              return (
                <li key={s}>
                  <button
                    type="button"
                    data-sound={k}
                    aria-pressed={selected === k}
                    onClick={() => tap(k)}
                    className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3 text-sm ${
                      selected === k
                        ? "border-2 border-teal-600 dark:border-gold-500"
                        : five.includes(k)
                          ? "border-teal-600/40 bg-teal-600/5 dark:border-cream-200/40"
                          : "border-teal-600/15 dark:border-cream-200/15"
                    } text-ink-900 dark:text-cream-100`}
                  >
                    <span>{selected === k && playing >= 0 ? "🔊" : "▶"} {clock(s)}</span>
                    <span>{heard.has(k) && "dinlendi"}</span>
                    <span>
                      {numberOf(k) ? <b>{numberOf(k)} numarası</b> : `${((e - s) / 1000).toFixed(2).replace(".", ",")} sn`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {sound ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {!isOwn && (
                <button type="button" onClick={() => edit((f) => edits.start(f, selected, row))} className={OUTLINE}>
                  Bu, {row} numarası
                </button>
              )}
              {!isOwn && row < ROW_COUNT && (
                <button type="button" onClick={() => edit((f) => edits.start(f, selected, row + 1))} className={OUTLINE}>
                  Bu, {row + 1} numarası
                </button>
              )}
              <button type="button" onClick={() => reshape((f) => edits.drop(f, selected))} className={OUTLINE}>
                Gürültü, yok say
              </button>
              <button
                type="button"
                onClick={() => reshape((f) => edits.split(f, selected, quietestPoint(samples, RATE, sound)))}
                className={OUTLINE}
              >
                İki ses, ayır
              </button>
              <button
                type="button"
                disabled={selected + 1 >= count}
                onClick={() => reshape((f) => edits.joinNext(f, selected))}
                className={OUTLINE}
              >
                Sonrakiyle birleştir
              </button>
              {[["Başı", 0, -50], ["Başı", 0, 50], ["Sonu", 1, -50], ["Sonu", 1, 50]].map(([name, side, by]) => (
                <button
                  key={name + by}
                  type="button"
                  onClick={() => reshape((f) => edits.move(f, selected, side, by))}
                  className={OUTLINE}
                >
                  {name} {by < 0 ? "erken" : "geç"}
                </button>
              ))}
            </div>
          ) : (
            <p className={`mt-2 ${NOTE}`}>Dinlemek ve düzeltmek için bir sese dokun.</p>
          )}
        </>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {view.at && !view.refused && !view.suspect && (
          <button
            type="button"
            disabled={!samples || (view.state === "eksik" && !allHeard)}
            onClick={() => {
              if (view.state === "eksik") edit((f) => edits.check(f, row));
              onCheck();
            }}
            className={PRIMARY}
          >
            {view.state === "eksik" ? "Beşini de dinledim, onaya geç" : "Dinleyip onayla"}
          </button>
        )}
        {upload}
        {data.rows[row] && (
          <button
            type="button"
            onClick={() => rejectRow(row).then(onData, (err) => setError(errorText(err)))}
            className={OUTLINE}
          >
            Satırın onayını kaldır
          </button>
        )}
        {isOwn && data.main && (
          <button
            type="button"
            onClick={() => dropOwnFile(row).then(onData, (err) => setError(errorText(err)))}
            className={OUTLINE}
          >
            Ayrı dosyadan vazgeç
          </button>
        )}
      </div>
      {error && <p role="alert" className={ALERT}>{error}</p>}
    </section>
  );
}

const reviewName = (no) => `hoca-kontrol-${no}.wav`;

/**
 * Uzaktaki hocaya dinletme: uygulamanın kestiği sesler eşleştirdiği sırayla
 * tek dosyada gider, hoca yanlış satırların numarasını söyler.
 */
function TeacherReview({ data, onData, onMessage }) {
  const [ready, setReady] = useState(null); // hazırlanan dosya: { file, sent }
  const [busy, setBusy] = useState(false);
  const [offerFile, setOfferFile] = useState(false);
  const [asking, setAsking] = useState(false);
  const waiting = rowsToSend(data);
  const { sent } = data;
  const sentRows = Object.keys(sent?.rows ?? {}).map(Number);
  const wrong = sent?.wrong ?? [];
  const good = sentRows.filter((n) => !wrong.includes(n));

  // Hazır dosya eski kesimleri taşımasın: satırlar değişince atılır.
  const rows = data.rows;
  useEffect(() => setReady((old) => (old && old.rows !== rows ? null : old)), [rows]);

  const prepare = async () => {
    setBusy(true);
    onMessage(null);
    try {
      const built = await buildReview(dayOf(new Date()));
      setReady({ file: new File([built.wav], reviewName(built.sent.no), { type: "audio/wav" }), sent: built.sent, rows });
    } catch (err) {
      onMessage({ error: true, text: errorText(err) });
    }
    setBusy(false);
  };
  const finish = (text) => {
    try {
      onData(markSent(ready.sent));
      setReady(null);
      setOfferFile(false);
      onMessage({ text });
    } catch (err) {
      onMessage({ error: true, text: errorText(err) });
    }
  };
  const share = async () => {
    const result = await shareFile(ready.file);
    if (result === "done") finish("Dosya paylaşıldı. Hoca yanıt verince aşağıda işaretle.");
    else if (result !== "cancelled") {
      setOfferFile(true);
      onMessage({ error: true, text: "Dosya paylaşılamadı. İndirip hocana kendin gönderebilirsin." });
    }
  };
  const act = (run) => {
    try {
      onData(run());
    } catch (err) {
      onMessage({ error: true, text: errorText(err) });
    }
  };
  const answer = async () => {
    setAsking(false);
    try {
      const { data: next, approved, skipped } = await answerReview(sent, dayOf(new Date()));
      onData(next);
      onMessage({
        text:
          `${approved.length} satır hoca onaylı.` +
          (wrong.length ? ` ${wrong.length} satır derste kullanılmayacak.` : "") +
          (skipped.length ? ` ${skipped.join(", ")}. satır gönderildikten sonra değiştiği için onaylanmadı.` : ""),
      });
    } catch (err) {
      onMessage({ error: true, text: errorText(err) });
    }
  };

  if (!waiting.length && !sentRows.length) return null;
  return (
    <div className="mt-4 rounded-xl border border-teal-600/20 p-3 dark:border-cream-200/20">
      <h3 className="text-sm font-semibold text-ink-900 dark:text-cream-100">Hoca yanında değilse</h3>
      {waiting.length > 0 && !ready && !sent && (
        <>
          <p className={`mt-1 ${NOTE}`}>
            {waiting.length} satırın sesi, derste çalacağı hâliyle ve sırasıyla tek dosyada birleşir. Hoca onu okuma
            listesiyle karşılaştırıp yanlış satırların numarasını söyler.
          </p>
          <button type="button" disabled={busy} onClick={prepare} className={`${OUTLINE} mt-2`}>
            {busy ? "Dosya hazırlanıyor…" : "Hocaya dinlet"}
          </button>
        </>
      )}
      {ready && (
        <div className="mt-2 flex flex-col gap-2">
          <p className={TEXT}>Dosya hazır: {Object.keys(ready.sent.rows).length} satır. Okuma listesini de gönder.</p>
          <button type="button" onClick={share} className={PRIMARY}>
            Hocaya gönder
          </button>
          {offerFile && (
            <button
              type="button"
              onClick={() => {
                downloadFile(ready.file);
                finish("Dosya indiriliyor. Hocana gönder; yanıt verince aşağıda işaretle.");
              }}
              className={OUTLINE}
            >
              Dosyayı indir
            </button>
          )}
        </div>
      )}
      {sentRows.length > 0 && !ready && (
        <>
          <p className={`mt-3 ${TEXT}`}>
            <b>{reviewName(sent.no)}</b> dosyasındaki {sentRows.length} satır hocanın yanıtını bekliyor. Yanlış dediği numaralara dokun:
          </p>
          <ul className="mt-2 grid grid-cols-6 gap-1">
            {sentRows.map((n) => (
              <li key={n}>
                <button
                  type="button"
                  aria-label={`Satır ${n} yanlış`}
                  aria-pressed={wrong.includes(n)}
                  onClick={() => act(() => toggleWrong(sent.no, n))}
                  className={`min-h-11 w-full min-w-11 rounded-lg border text-sm text-ink-900 dark:text-cream-100 ${
                    wrong.includes(n) ? "border-2 border-red-600 font-bold dark:border-red-400" : "border-teal-600/20 dark:border-cream-200/20"
                  }`}
                >
                  {wrong.includes(n) ? "✗ " : ""}
                  {n}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setAsking(true)} className={`${PRIMARY} mt-2`}>
            Hocanın yanıtını kaydet
          </button>
          <button type="button" onClick={() => act(() => cancelSent(sent.no))} className={`${OUTLINE} mt-2`}>
            Gönderimi iptal et
          </button>
          <p className={`mt-1 ${NOTE}`}>
            Yeni satırları göndermek için önce bu dosyanın yanıtını kaydet ya da gönderimi iptal et.
          </p>
        </>
      )}
      {asking && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Hoca onayı"
            className="w-full max-w-sm rounded-t-2xl bg-cream-50 p-5 shadow-lg dark:bg-ink-900 sm:rounded-2xl"
          >
            <p className="text-base font-semibold text-ink-900 dark:text-cream-100">
              Hoca bu kaydı dinleyip onayladı mı?
            </p>
            <p className={`mt-1 ${TEXT}`}>Dosya: {reviewName(sent.no)}</p>
            <p className={`mt-2 ${TEXT}`}>
              Doğru: {good.length ? `${good.join(", ")}. Bu ${good.length} satır derste çalmaya başlar.` : "yok."}
            </p>
            <p className={`mt-1 ${TEXT}`}>
              Yanlış: {wrong.length ? `${[...wrong].sort((a, b) => a - b).join(", ")}. Derste çalmaz.` : "yok."}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button type="button" onClick={answer} className={PRIMARY}>
                Evet, hoca dinledi
              </button>
              <button type="button" onClick={() => setAsking(false)} className={OUTLINE}>
                Hayır, vazgeç
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Ayarlar → Öğren sesleri: hoca kaydını yükleme, bölme, onaylama ve silme. */
export default function LearnSoundsScreen({ onBack }) {
  const [{ status, data }, setRecord] = useState(loadSounds);
  const [{ missing, stored }, setDevice] = useState({ missing: [], stored: false });
  const [loads, setLoads] = useState(0); // aynı dosya yeniden yüklenince ekran sesi baştan açsın
  const [takes, setTakes] = useState(0);
  const [view, setView] = useState(null); // null: liste, { row, fix }
  const [byTeacher, setByTeacher] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(null); // "hoca" | "kendi"
  const [message, setMessage] = useState(null); // { error, text }

  const setData = (next) => setRecord({ status: "ok", data: next });

  useEffect(() => {
    let cancelled = false;
    teacherStatus().then((s) => !cancelled && setDevice(s));
    countTakes().then((n) => !cancelled && setTakes(n));
    return () => {
      cancelled = true;
    };
  }, [data]);
  useEffect(() => closeFile, []);

  const open = (next) => {
    setMessage(null);
    setView(next);
    window.scrollTo(0, 0);
  };

  const load = async (file, row = null) => {
    setBusy(true);
    setMessage(null);
    requestPersistence();
    try {
      const { id, known, restored } = await importFile(file, row);
      const next = loadSounds().data;
      setData(next);
      setLoads((n) => n + 1);
      const loaded = next.files[id];
      const found = loaded.sounds.length;
      if (loaded.only !== null) setView({ row: loaded.only, fix: rowView(next, loaded.only).state === "eksik" });
      setMessage({
        text: known
          ? `Bu kayıt daha önce yüklenmişti: sınırlar ve ${restored} satırın onayı geri geldi.`
          : loaded.only !== null
            ? `Dosyada ${found} ses bulundu.`
            : Object.keys(loaded.starts).length
              ? `Kayıt bölündü: ${found} ses. Şimdi satırların numarasını doğrula.`
              : `Kayıtta ${found} ses bulundu; ${ROW_COUNT * 5} olmalıydı ya da araları düzensiz. Yanlış eşleşme olmasın diye satırlar ayrılmadı: önce 1. satıra dokunup 1 numarasının yerini göster.`,
      });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
    setBusy(false);
  };

  const remove = async () => {
    try {
      if (confirming === "hoca") setData(await deleteTeacherSounds());
      else {
        await deleteTakes();
        setTakes(0);
      }
      setMessage({ text: "Kayıtlar silindi." });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
    setConfirming(null);
  };

  const states = ROW_NUMBERS.map((n) => stateOf(data, n, missing));
  const total = (name) => states.filter((s) => s === name).length;
  const canDelete = stored || status === "damaged";
  const hasAny = data.main !== null || Object.keys(data.rows).length > 0 || Object.keys(data.own).length > 0;
  // Hoca yerleri kesin olan bütün satırlara bakar, senin onayladıklarına da.
  const teacherNext = () =>
    ROW_NUMBERS.find(
      (n) => teacherPending(data, n),
    ) ?? null;
  const following = byTeacher ? teacherNext() : nextWaiting(data);

  const advance = (next, row) => {
    setData(next);
    const later = byTeacher
      ? (ROW_NUMBERS.slice(row).find((n) => teacherPending(next, n)) ?? null)
      : nextWaiting(next, row);
    if (later === null) open(null);
    else open({ row: later, fix: false });
  };

  return (
    <div className="flex min-h-full flex-col px-5 py-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={view ? () => open(null) : onBack}
          className="min-h-11 pr-4 text-sm text-teal-700 dark:text-gold-500"
        >
          ← {view ? "Satırlar" : "Geri"}
        </button>
        <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">Öğren sesleri</h1>
        <span className="w-10" />
      </div>

      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={message.error ? ALERT : "mt-3 text-sm text-teal-700 dark:text-gold-500"}
        >
          {message.text}
        </p>
      )}

      {view ? (
        view.fix ? (
          <RowFix
            key={`fix-${view.row}-${loads}`}
            data={data}
            row={view.row}
            busy={busy}
            onData={setData}
            onFile={load}
            onCheck={() => open({ row: view.row, fix: false })}
          />
        ) : (
          <RowCheck
            key={`check-${view.row}-${loads}-${byTeacher}`}
            data={data}
            row={view.row}
            byTeacher={byTeacher}
            onApproved={(next) => advance(next, view.row)}
            onRejected={(next) => (byTeacher ? advance(next, view.row) : (setData(next), open(null)))}
            onFix={(next) => {
              setData(next);
              open({ row: view.row, fix: true });
            }}
          />
        )
      ) : (
        <>
          <section className={CARD}>
            <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">Hoca kaydı</h2>
            <p className={`mt-1 ${NOTE}`}>
              Hocanın sesi yalnızca bu telefonda durur. Siteye, yedek dosyasına ya da başka bir yere gönderilmez;
              yalnızca sen “Hocaya dinlet” dersen paylaşılır. Asıl dosyayı sen sakla.
            </p>
            {status !== "ok" && (
              <p role="alert" className={ALERT}>
                {status === "newer"
                  ? "Ses kaydı uygulamanın daha yeni bir sürümüne ait. Kaydına dokunulmadı; önce uygulamayı güncelle."
                  : "Ses kaydının bilgisi okunamadı; hoca sesleri çalınmıyor. Kaydı yeniden yüklersen bozuk bilginin aslı ayrıca saklanır."}
              </p>
            )}
            {missing.length > 0 && (
              <p role="alert" className={ALERT}>
                Onayladığın {missing.length} satırın sesi bu cihazda yok; yedek dosyası sesi içermez. Aynı dosyayı yeniden
                yükle, onayların geri gelir.
              </p>
            )}
            {!hasAny && (
              <p className={`mt-2 ${TEXT}`}>
                Hoca okuma listesini tek kayıtta okur: her satırda numara, harfin adı, üstün, esre, ötre. Dosyayı seçince
                uygulama sesleri ayırır, sen satır satır numarayı doğrularsın, hoca da son onayı verir. Hocanın
                onaylamadığı ses derste çalmaz.
              </p>
            )}
            {hasAny && (
              <>
                <p className={`mt-2 ${TEXT}`}>
                  {total("onayli")} satır hoca onaylı, {total("hocada")} satır hoca onayı bekliyor, {total("bekliyor")} satır
                  kontrol bekliyor, {total("eksik")} satır eksik.
                </p>
                {total("hocada") > 0 && (
                  <p className={`mt-1 ${TEXT}`}>
                    <b>Hoca onayı bekleyen satırlar derste henüz çalmaz.</b>
                  </p>
                )}
                <fieldset className="mt-3 grid grid-cols-2 gap-2">
                  <legend className={`mb-1 ${NOTE}`}>Kim dinliyor?</legend>
                  {[["Ben", false], ["Hocam", true]].map(([label, value]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={byTeacher === value}
                      onClick={() => setByTeacher(value)}
                      className={`${OUTLINE} ${byTeacher === value ? "border-2 font-semibold" : ""}`}
                    >
                      {byTeacher === value ? "✓ " : ""}
                      {label}
                    </button>
                  ))}
                </fieldset>
                {following !== null && (
                  <button type="button" onClick={() => open({ row: following, fix: false })} className={`${PRIMARY} mt-3`}>
                    {byTeacher ? "Dinleyip onayla" : "Numaraları doğrula"} (satır {following})
                  </button>
                )}
                <TeacherReview data={data} onData={setData} onMessage={setMessage} />
                <ul className="mt-3 grid grid-cols-4 gap-2">
                  {ROW_NUMBERS.map((n) => {
                    const [icon, label] = STATES[states[n - 1]];
                    return (
                      <li key={n}>
                        <button
                          type="button"
                          aria-label={`Satır ${n}, ${label}`}
                          onClick={() => {
                            const at = rowView(data, n);
                            const canCheck = at?.at && (at.state !== "eksik" || (byTeacher && (at.refused || at.suspect)));
                            open({ row: n, fix: !canCheck });
                          }}
                          className={`flex min-h-14 w-full items-center justify-between rounded-xl border px-2 text-sm text-ink-900 dark:text-cream-100 ${
                            states[n - 1] === "onayli"
                              ? "border-teal-600 bg-teal-600/10 dark:border-gold-500"
                              : states[n - 1] === "eksik"
                                ? "border-dashed border-red-600 dark:border-red-400"
                                : "border-teal-600/20 dark:border-cream-200/20"
                          }`}
                        >
                          <span>{n}</span>
                          <Arabic className="text-2xl">{rowTexts(n)[0]}</Arabic>
                          <span aria-hidden="true">{icon}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className={`mt-2 ${NOTE}`}>✓ hoca onayladı · … hoca onayı bekliyor · ? kontrol bekliyor · ! eksik ya da emin olunamayan{missing.length > 0 && " · ⌀ sesi bu cihazda yok"}</p>
              </>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <FileButton
                label={hasAny ? "Kaydı yeniden ya da başka kayıt yükle" : "Hoca kaydını seç"}
                name="Hoca kaydını seç"
                busy={busy}
                primary={!hasAny}
                onFile={(f) => load(f)}
              />
              {(hasAny || canDelete) && (
                <button type="button" onClick={() => setConfirming("hoca")} className={OUTLINE}>
                  Hoca kaydını sil
                </button>
              )}
            </div>
          </section>

          <section className={CARD}>
            <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">Kendi kayıtların</h2>
            <p className={`mt-1 ${TEXT}`}>
              {takes ? `${takes} kaydın var; yalnızca bu telefonda durur ve yedeğe girmez.` : "Henüz kaydın yok."}
            </p>
            {takes > 0 && (
              <button type="button" onClick={() => setConfirming("kendi")} className={`${OUTLINE} mt-3`}>
                Kendi kayıtlarımı sil
              </button>
            )}
          </section>

          {confirming && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Silmeyi onayla"
                className="w-full max-w-sm rounded-t-2xl bg-cream-50 p-5 shadow-lg dark:bg-ink-900 sm:rounded-2xl"
              >
                <p className={TEXT}>
                  {confirming === "hoca"
                    ? "Hoca kaydı, kesim sınırları ve onaylar bu telefondan silinecek. Ders ilerlemen değişmez. Geri alınamaz."
                    : `${takes} ses kaydın bu telefondan silinecek. Ders ilerlemen değişmez. Geri alınamaz.`}
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <button type="button" onClick={remove} className={PRIMARY}>
                    Sil
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className={OUTLINE}>
                    Vazgeç
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
