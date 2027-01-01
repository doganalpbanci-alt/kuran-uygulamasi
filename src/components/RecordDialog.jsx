import { useEffect, useRef, useState } from "react";
import { downloadFile, shareFile } from "../lib/download";
import { wordClip } from "../lib/learn/audio";
import { MAX_SECONDS, canRecord, startRecording } from "../lib/learn/recording";
import { SoundError, deleteTake, getTake, saveTake, teacherClip } from "../lib/learn/sounds";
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
 * henüz kendi okuyup kontrol etmemiştir.
 */
export default function RecordDialog({ item, text, withModel = true, onSent, onClose }) {
  const isWord = item.type === "kelime";
  const sounds = useSoundPlayer();
  const reciter = useClipPlayer();
  const session = useRef(null);
  const closed = useRef(false);
  const [model, setModel] = useState(null); // hocanın WAV'ı ya da kârinin klibi
  const [take, setTake] = useState(null);
  const [state, setState] = useState("bos"); // bos | aciliyor | kayit | isleniyor
  const [message, setMessage] = useState(null); // { error, text }
  const [offerFile, setOfferFile] = useState(false);

  useEffect(() => {
    closed.current = false;
    let cancelled = false;
    getTake(item.id).then((t) => !cancelled && setTake(t));
    if (withModel) {
      (isWord ? wordClip(item.ref) : teacherClip(item.id)).then(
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
  }, [item, isWord, withModel]);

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
    const timer = setTimeout(finish, MAX_SECONDS * 1000);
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
    setMessage({ text: `${text} Hoca "tekrar çalış" derse Öğren ekranındaki listeden işaretle.` });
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
          Kaydın yalnızca bu telefonda durur; sen göndermedikçe hiçbir yere gitmez.
        </p>
        <p className="text-center">
          <Arabic className="text-6xl">{text}</Arabic>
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
          {state === "kayit" && <p className={NOTE}>Kaydediliyor; en çok {MAX_SECONDS} saniye.</p>}
          {take && state === "bos" && (
            <>
              <button type="button" onClick={() => (playing ? stopAll() : compare())} className={PRIMARY}>
                {playing ? "■ Durdur" : model ? `▶ Önce ${modelName}, sonra sen` : "▶ Kaydını dinle"}
              </button>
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
                  Kaydı sil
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
            Derse dön
          </button>
        </div>
      </div>
    </div>
  );
}
