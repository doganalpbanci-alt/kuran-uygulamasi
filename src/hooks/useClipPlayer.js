import { useCallback, useEffect, useRef, useState } from "react";
import { isAudioCached } from "../lib/offline";

/**
 * Bir ses dosyasının tamamını ya da { start, end } (ms) aralığını çalar.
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
    ({ url, start = 0, end = Infinity }) => {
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
      const watch = () => {
        if (!isCurrent()) return;
        if (audio.currentTime * 1000 >= end) stop();
        else frameRef.current = requestAnimationFrame(watch);
      };

      audio.addEventListener("error", fail);
      audio.addEventListener("ended", finish);
      // Telefon araya girince (arama, kulaklık çıkması) ses kendiliğinden durur.
      audio.addEventListener("pause", finish);
      // Sayfa arkadayken kare çizilmez; kelimenin sonu buradan da denetlenir.
      audio.addEventListener("timeupdate", () => {
        if (audio.currentTime * 1000 >= end) finish();
      });
      // Yer, dosyanın bilgisi gelmeden ayarlanırsa bazı tarayıcılar yok sayar.
      audio.addEventListener("loadedmetadata", () => {
        if (start) audio.currentTime = start / 1000;
      });
      audio.src = url;
      setPlaying(true);
      // Telefonlar sesi yalnızca dokunuşun içinde başlatır; bu yüzden beklemeden.
      audio.play().then(watch, fail);
    },
    [stop],
  );

  return { play, stop, playing, problem };
}
