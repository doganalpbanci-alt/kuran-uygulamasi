import { useCallback, useEffect, useRef, useState } from "react";
import { isAudioCached } from "../lib/offline";

/**
 * Bir ses dosyasının tamamını ya da { start, end } (ms) aralığını çalar.
 * `rate` çalma hızıdır, perdeyi değiştirmez; `times` kaç kez çalınacağıdır.
 * `onEnd` yalnızca ses sonuna kadar çalınınca, `onTime` her karede yerle (ms) çağrılır.
 * problem: null | "offline" (indirilmemiş ve internet yok) | "failed"
 */
export function useClipPlayer() {
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState(null);

  const stop = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    const audio = audioRef.current;
    audioRef.current = null; // Bundan sonra gelen olaylar yok sayılır.
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
    }
    setPlaying(false);
  }, []);

  useEffect(() => stop, [stop]);

  const play = useCallback(
    ({ url, start = 0, end = Infinity, rate = 1, times = 1 }, onEnd, onTime) => {
      stop();
      setProblem(null);
      const audio = new Audio();
      audioRef.current = audio;
      const isCurrent = () => audioRef.current === audio;

      const fail = async () => {
        if (!isCurrent()) return;
        stop();
        const missing = !navigator.onLine && !(await isAudioCached(url));
        setProblem(missing ? "offline" : "failed");
      };
      const finish = () => isCurrent() && stop();
      let left = times;
      let turning = false; // Başa dönerken gelen eski "bitti" olayları sayılmaz.
      const complete = () => {
        if (!isCurrent() || turning) return;
        if (--left > 0) {
          turning = true;
          cancelAnimationFrame(frameRef.current);
          audio.currentTime = start / 1000;
          audio.play().then(() => {
            turning = false;
            watch();
          }, fail);
          return;
        }
        stop();
        onEnd?.();
      };
      const watch = () => {
        if (!isCurrent() || turning) return;
        onTime?.(audio.currentTime * 1000);
        if (audio.currentTime * 1000 >= end) complete();
        else frameRef.current = requestAnimationFrame(watch);
      };

      audio.addEventListener("error", fail);
      audio.addEventListener("ended", complete);
      // Telefon araya girince (arama, kulaklık çıkması) ses kendiliğinden durur.
      // Dosya bitince de önce bu olay gelir; o durum kesilme değildir.
      audio.addEventListener("pause", () => (audio.ended ? complete() : turning || finish()));
      // Sayfa arkadayken kare çizilmez; kelimenin sonu buradan da denetlenir.
      audio.addEventListener("timeupdate", () => {
        if (audio.currentTime * 1000 >= end) complete();
      });
      // Yer, dosyanın bilgisi gelmeden ayarlanırsa bazı tarayıcılar yok sayar.
      audio.addEventListener("loadedmetadata", () => {
        if (start) audio.currentTime = start / 1000;
      });
      // Dosya yüklenince hız varsayılana döner; ikisi de ayarlanır.
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      audio.webkitPreservesPitch = true;
      audio.src = url;
      setPlaying(true);
      // Telefonlar sesi yalnızca dokunuşun içinde başlatır; bu yüzden beklemeden.
      audio.play().then(watch, fail);
    },
    [stop],
  );

  return { play, stop, playing, problem };
}
