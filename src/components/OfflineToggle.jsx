import { useEffect, useRef, useState } from "react";
import {
  cacheApiSupported,
  deleteAudio,
  downloadAudio,
  isAudioCached,
} from "../lib/offline";

// Süren indirmeler, dosya listesine göre: { controller, done, show }. `show`
// ekrandaki bileşene haber verir; bileşen kalkınca null olur.
const runs = new Map();

/**
 * Bir veya birden çok ses dosyasını offline kullanım için indirir.
 * Tilavet ayet başına ayrı mp3 olduğu için urls yüzlerce öğe olabilir;
 * ilerleme dosya sayısına göre hesaplanır.
 *
 * `forLesson`: ders ekranında düğmeler büyüktür ve "Kaldır" yoktur; aynı
 * dosyalar bir surenin indirilmiş tilavetine de ait olabilir.
 */
export default function OfflineToggle({ urls, label = "Offline'a indir", forLesson = false }) {
  const [status, setStatus] = useState("checking");
  const [done, setDone] = useState(0);
  const [error, setError] = useState(null);
  const runRef = useRef(null);

  // urls her render'da yeni dizi olarak gelebilir. Referansa bağlanırsak
  // ses çalarken üst bileşenin her render'ında tüm dosyalar için cache
  // yeniden taranır; içeriğe bağlı sabit bir anahtar kullanıyoruz.
  const urlsKey = urls.join("|");

  const attach = (run) => {
    runRef.current = run;
    run.show = (next) => {
      if (next.done !== undefined) setDone(next.done);
      if (next.status) setStatus(next.status);
      if (next.error) setError(next.error);
    };
    run.show({ status: "downloading", done: run.done });
  };

  useEffect(() => {
    let cancelled = false;
    const list = urlsKey ? urlsKey.split("|") : [];

    if (!cacheApiSupported || list.length === 0) {
      setStatus("unsupported");
      return;
    }

    if (runs.has(urlsKey)) {
      attach(runs.get(urlsKey));
    } else {
      setStatus("checking");
      Promise.all(list.map(isAudioCached)).then((results) => {
        if (cancelled || runs.has(urlsKey)) return;
        const cachedCount = results.filter(Boolean).length;
        setDone(cachedCount);
        setStatus(cachedCount === list.length ? "cached" : "absent");
      });
    }

    return () => {
      cancelled = true;
      const run = runRef.current;
      runRef.current = null;
      if (!run) return;
      run.show = null;
      // Ders başlayınca bu bölüm ekrandan kalkar; indirme arkada sürmeli.
      if (!forLesson) run.controller.abort();
    };
  }, [urlsKey, forLesson]);

  const handleDownload = async () => {
    setError(null);
    const run = { controller: new AbortController(), done: 0, show: null };
    const { signal } = run.controller;
    if (forLesson) runs.set(urlsKey, run);
    attach(run);

    let result = { status: "cached" };
    try {
      for (const url of urls) {
        if (signal.aborted) break;
        if (!(await isAudioCached(url))) await downloadAudio(url, { signal });
        run.done += 1;
        run.show?.({ done: run.done });
      }
    } catch (err) {
      result = { status: "error", error: err.message };
    }
    if (signal.aborted) result = { status: "absent" };
    runs.delete(urlsKey);
    run.show?.(result);
  };

  const handleDelete = async () => {
    await Promise.all(urls.map(deleteAudio));
    setDone(0);
    setStatus("absent");
  };

  if (status === "unsupported") return null;

  const size = forLesson ? "min-h-11 min-w-11" : "";
  const percent = urls.length ? Math.round((done / urls.length) * 100) : 0;

  return (
    <div className="px-5 pt-3 text-xs">
      {status === "checking" && (
        <span className="text-ink-700/50 dark:text-cream-200/50">…</span>
      )}

      {status === "absent" && (
        <button
          type="button"
          onClick={handleDownload}
          className={`rounded-full border border-teal-600/30 px-3 py-1.5 text-teal-700 dark:border-cream-200/30 dark:text-cream-100 ${size}`}
        >
          ↓ {label}
        </button>
      )}

      {status === "downloading" && (
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-cream-200 dark:bg-white/10">
            <div
              className="h-full bg-teal-600 transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="tabular-nums text-ink-700/60 dark:text-cream-200/60">
            {urls.length > 1 ? `${done}/${urls.length}` : `${percent}%`}
          </span>
          <button
            type="button"
            onClick={() => runRef.current?.controller.abort()}
            className={`text-ink-700/60 underline dark:text-cream-200/60 ${size}`}
          >
            İptal
          </button>
        </div>
      )}

      {status === "cached" && (
        <div className="flex items-center gap-2 text-teal-700 dark:text-gold-500">
          <span>✓ Offline kullanıma hazır</span>
          {!forLesson && (
            <button
              type="button"
              onClick={handleDelete}
              className="text-ink-700/50 underline dark:text-cream-200/50"
            >
              Kaldır
            </button>
          )}
        </div>
      )}

      {status === "error" && (
        <div className="flex items-center gap-2">
          <span className="text-red-600 dark:text-red-400">{error}</span>
          <button
            type="button"
            onClick={handleDownload}
            className={`text-teal-700 underline dark:text-gold-500 ${size}`}
          >
            Tekrar dene
          </button>
        </div>
      )}
    </div>
  );
}
