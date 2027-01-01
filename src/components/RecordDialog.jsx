import { useEffect, useRef, useState } from "react";
import { downloadFile, shareFile } from "../lib/download";
import { verseClip, wordClip } from "../lib/learn/audio";
import { MAX_SECONDS, MAX_VERSE_SECONDS, canRecord, startRecording } from "../lib/learn/recording";
import { dateOf, dayOf } from "../lib/learn/schedule";
import {
  SoundError, deleteTake, deleteVerseTake, getTake, getVerseTakes, saveTake, saveVerseTake, teacherClip,
} from "../lib/learn/sounds";
import { useClipPlayer } from "../hooks/useClipPlayer";
import { unlockSound, useSoundPlayer } from "../hooks/useSoundPlayer";
import { Arabic } from "./LearnText";

const PRIMARY =
  "min-h-12 w-full rounded-xl bg-teal-600 px-4 py-3 text-base font-medium text-cream-50 disabled:opacity-60 dark:bg-gold-500 dark:text-ink-900";
const OUTLINE =
  "min-h-12 w-full rounded-xl border border-teal-600/30 px-4 py-3 text-base text-teal-700 disabled:opacity-60 dark:border-cream-200/30 dark:text-cream-100";
const NOTE = "text-center text-sm text-ink-700/70 dark:text-cream-200/70";

/**
 * Kendi sesini kaydetme ve hocanın ya da kârinin sesiyle art arda dinleme.
 * Kayıt yalnızca bu cihazda durur; kullanıcı "Hocaya gönder" derse telefonun
 * paylaş menüsüne verilir. `withModel` yanlışsa kâri sesi verilmez: öğrenci kelimeyi
 * henüz kendi okuyup kontrol etmemiştir. Ayette ilk kayıt saklanır, son kayıt yenisiyle
 * değişir; ikisi yan yana dinlenir.
 */
const formatDay = (day) => dateOf(day).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
export default function RecordDialog({ item, text, withModel = true, onSent, onClose, closeLabel = "Derse dön" }) {
  const isVerse = item.type === "ayet";
  const isWord = item.type === "kelime" || isVerse; // Karşılaştırılan ses kârinindir.
  const maxSeconds = isVerse ? MAX_VERSE_SECONDS : MAX_SECONDS;
  const sounds = useSoundPlayer();
  const reciter = useClipPlayer();
  const session = useRef(null);
  const closed = useRef(false);
  const [model, setModel] = useState(null); // hocanın WAV'ı ya da kârinin klibi
  const [take, setTake] = useState(null); // en son kayıt
  const [verseTakes, setVerseTakes] = useState(null); // { first, last }; yalnızca ayette
  const [state, setState] = useState("bos"); // bos | aciliyor | kayit | isleniyor
  const [message, setMessage] = useState(null); // { error, text }
  const [offerFile, setOfferFile] = useState(false);

  useEffect(() => {
    closed.current = false;
    let cancelled = false;
    if (isVerse) {
      getVerseTakes(item.id).then(
        (t) => !cancelled && showTakes(t),
        () => !cancelled && setMessage({ error: true, text: "Kayıtların okunamadı. Pencereyi kapatıp yeniden aç." }),
      );
    } else getTake(item.id).then((t) => !cancelled && setTake(t));
    if (withModel) {
      (isVerse ? verseClip(item.key) : isWord ? wordClip(item.clip ?? item.ref).then((c) => c ?? verseClip(item.ref.replace(/:\d+$/, ""))) : teacherClip(item.id)).then(
        (m) => !cancelled && setModel(m),
        () => {},
      );
    }
    return () => {
      cancelled = true;
      closed.current = true;
      session.current?.cancel();
      session.current = null;
    };
  }, [item, isWord, isVerse, withModel]);

  const showTakes = (takes) => {
    setVerseTakes(takes);
    setTake((takes.last ?? takes.first)?.wav ?? null);
  };
  /** Yalnızca kendi kayıtları, sırayla; kâri çalmaz. */
  const playTakes = async (...list) => {
    setMessage(null);
    reciter.stop();
    if ((await sounds.play(list.map((t) => t.wav), 600)) === "failed" && !closed.current) {
      setMessage({ error: true, text: "Ses çalınamadı. Yeniden dokun." });
    }
  };

  const compare = async (mine = take) => {
    setMessage(null);
    reciter.stop();
    const play = async (list) => {
      if ((await sounds.play(list, 600)) === "failed" && !closed.current) {
        setMessage({ error: true, text: "Ses çalınamadı. Yeniden dokun." });
      }
    };
    if (model && isWord) {
      unlockSound();
      reciter.play(model, () => play([mine]));
    } else await play(model ? [model, mine] : [mine]);
  };

  const finish = async () => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    setState("isleniyor");
    try {
      if (isVerse) {
        const takes = await saveVerseTake(item.id, await current.stop(), dayOf(new Date()));
        if (closed.current) return;
        showTakes(takes);
        setState("bos");
        return setMessage({ text: takes.last ? "Son kaydın değişti; ilk kaydın duruyor." : "İlk kaydın saklandı." });
      }
      const wav = await saveTake(item.id, await current.stop());
      if (closed.current) return;
      setTake(wav);
      setState("bos");
      compare(wav);
    } catch (err) {
      if (closed.current) return;
      setState("bos");
      setMessage({ error: true, text: err instanceof SoundError ? err.message : "Kayıt alınamadı." });
    }
  };

  useEffect(() => {
    if (state !== "kayit") return;
    const timer = setTimeout(finish, maxSeconds * 1000);
    return () => clearTimeout(timer);
    // `finish` yalnızca ref ve sabit işlevler kullanır; kayıt başına bir zamanlayıcı yeter.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const record = async () => {
    sounds.stop();
    reciter.stop();
    setMessage(null);
    setOfferFile(false);
    setState("aciliyor");
    unlockSound();
    try {
      const started = await startRecording();
      if (closed.current) return started.cancel();
      session.current = started;
      setState("kayit");
    } catch (err) {
      if (closed.current) return;
      setState("bos");
      setMessage({ error: true, text: err instanceof SoundError ? err.message : "Kayıt başlatılamadı." });
    }
  };

  const remove = async () => {
    sounds.stop();
    reciter.stop();
    try {
      if (isVerse) {
        const which = verseTakes.last ? "Son kaydın" : "İlk kaydın";
        if (!window.confirm(`${which} silinsin mi? Geri alınamaz.`)) return;
        showTakes(await deleteVerseTake(item.id));
        setOfferFile(false);
        return setMessage({ text: `${which} silindi.` });
      }
      await deleteTake(item.id);
      setTake(null);
      setOfferFile(false);
      setMessage({ text: "Kaydın silindi." });
    } catch {
      setMessage({ error: true, text: "Kaydın silinemedi. Yeniden dene." });
    }
  };

  const asFile = () => new File([take], `okuma-${item.id}.wav`, { type: "audio/wav" });
  const sent = (text) => {
    onSent(item.id);
    setMessage({
      text: isVerse ? `${text} Hocanın yanıtını Öğren ekranındaki listeden işaretle.` : `${text} Hoca "tekrar çalış" derse Öğren ekranındaki listeden işaretle.`,
    });
  };
  const send = async () => {
    const result = await shareFile(asFile());
    if (result === "done") sent("Kayıt paylaşıldı.");
    if (result === "done" || result === "cancelled") return;
    setOfferFile(true);
    setMessage({
      error: true,
      text:
        result === "unsupported"
          ? "Bu tarayıcı ses dosyası paylaşmayı desteklemiyor. Kaydı indirip hocana kendin gönderebilirsin."
          : "Paylaşılamadı. Kaydı indirip hocana kendin gönderebilirsin.",
    });
  };

  const playing = sounds.playing >= 0 || reciter.playing;
  const stopAll = () => {
    sounds.stop();
    reciter.stop();
  };
  const modelName = isWord ? "kâri" : "hoca";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kendini kaydet"
        className="max-h-svh w-full max-w-sm overflow-y-auto rounded-t-2xl bg-cream-50 p-5 shadow-lg dark:bg-ink-900 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-semibold text-ink-900 dark:text-cream-100">Kendini kaydet</h2>
        <p className="mt-1 text-xs text-ink-700/70 dark:text-cream-200/70">
          {isVerse
            ? "İlk kaydın saklanır, son kaydın yenisiyle değişir. Yalnızca bu telefonda dururlar, yedeğe girmezler; sen göndermedikçe hiçbir yere gitmezler."
            : "Kaydın yalnızca bu telefonda durur; sen göndermedikçe hiçbir yere gitmez."}
        </p>
        <p className="text-center">
          <Arabic className={isVerse ? "text-2xl" : text.includes(" ") ? "text-4xl" : "text-6xl"}>{text}</Arabic>
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {!canRecord() ? (
            <p role="status" className={NOTE}>
              Bu tarayıcı ses kaydını desteklemiyor. Derse kayıtsız devam edebilirsin.
            </p>
          ) : state === "kayit" ? (
            <button type="button" onClick={finish} className={PRIMARY}>
              ■ Kaydı bitir
            </button>
          ) : (
            <button
              type="button"
              disabled={state !== "bos"}
              onClick={record}
              className={take ? OUTLINE : PRIMARY}
            >
              {state === "aciliyor" ? "Mikrofon açılıyor…" : state === "isleniyor" ? "Hazırlanıyor…" : take ? "● Yeniden kaydet" : "● Kaydı başlat"}
            </button>
          )}
          {state === "kayit" && <p className={NOTE}>Kaydediliyor; en çok {maxSeconds} saniye.</p>}
          {take && state === "bos" && (
            <>
              <button type="button" onClick={() => (playing ? stopAll() : compare())} className={PRIMARY}>
                {playing ? "■ Durdur" : model ? `▶ Önce ${modelName}, sonra sen` : "▶ Kaydını dinle"}
              </button>
              {verseTakes?.first && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {[["İlk kaydın", verseTakes.first], ["Son kaydın", verseTakes.last]].map(([name, t]) => (
                      <button key={name} type="button" disabled={!t || playing} onClick={() => playTakes(t)} className={`${OUTLINE} flex flex-col items-center`}>
                        <span>▶ {name}</span>
                        <span className="text-xs">{t ? formatDay(t.day) : "henüz yok"}</span>
                      </button>
                    ))}
                  </div>
                  {verseTakes.last && (
                    <button type="button" disabled={playing} onClick={() => playTakes(verseTakes.first, verseTakes.last)} className={OUTLINE}>
                      ▶ Önce ilk, sonra son kaydın
                    </button>
                  )}
                </>
              )}
              {!model && (
                <p className={NOTE}>
                  {withModel
                    ? `Karşılaştıracak ${modelName} sesi yok; yalnızca kendi kaydın çalınır.`
                    : "Kâri sesi, kelimeyi kontrol edince açılır."}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={send} className={OUTLINE}>
                  Hocaya gönder
                </button>
                <button type="button" onClick={remove} className={OUTLINE}>
                  {!isVerse ? "Kaydı sil" : verseTakes?.last ? "Son kaydı sil" : "İlk kaydı sil"}
                </button>
              </div>
            </>
          )}
          {offerFile && take && (
            <button
              type="button"
              onClick={() => {
                downloadFile(asFile());
                sent("Kayıt indiriliyor.");
                setOfferFile(false);
              }}
              className={OUTLINE}
            >
              Kaydı indir
            </button>
          )}
          {reciter.problem && (
            <p role="alert" className="text-center text-sm text-red-600 dark:text-red-400">
              {reciter.problem === "offline" ? "Kâri sesi indirilmemiş ve internet yok." : "Kâri sesi çalınamadı."}{" "}
              <button type="button" onClick={() => sounds.play([take])} className="min-h-11 px-2 underline">
                Yalnızca kaydını dinle
              </button>
            </p>
          )}
          {message && (
            <p
              role={message.error ? "alert" : "status"}
              className={`text-center text-sm ${message.error ? "text-red-600 dark:text-red-400" : "text-teal-700 dark:text-gold-500"}`}
            >
              {message.text}
            </p>
          )}
          <button type="button" onClick={onClose} className={OUTLINE}>
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
