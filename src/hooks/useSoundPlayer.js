import { useCallback, useEffect, useRef, useState } from "react";

let shared = null;

/** Uygulamanın tek ses çıkışı; telefonlar onu yalnızca bir dokunuştan sonra açar. */
function output() {
  shared ??= new AudioContext();
  // iPhone'da sessiz düğmesi dersin sesini kapatmasın (destekleyen sürümlerde).
  if (navigator.audioSession && navigator.audioSession.type !== "playback") {
    navigator.audioSession.type = "playback";
  }
  return shared;
}

/**
 * Dokunuşun içinde çağrılır: ses daha sonra, başka bir sesin ardından
 * çalınacaksa telefon çıkışı şimdiden açsın.
 */
export const unlockSound = () => {
  try {
    output().resume().catch(() => {});
  } catch {
    // Ses çıkışı kurulamadı; çalarken söylenir.
  }
};

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Cihazdaki kısa sesleri (WAV, ArrayBuffer) sırayla çalar; ağa çıkmaz.
 * play(list) sonucu: "done" | "stopped" | "failed" (ses çıkışı açılamadı).
 * `playing`: çalınan sesin sırası ya da -1.
 */
export function useSoundPlayer() {
  const run = useRef(null);
  const [playing, setPlaying] = useState(-1);

  const stop = useCallback(() => {
    const current = run.current;
    run.current = null;
    if (!current) return;
    current.source?.stop();
    setPlaying(-1);
  }, []);

  useEffect(() => stop, [stop]);

  const play = useCallback(
    async (list, pause = 350) => {
      stop();
      const mine = { source: null };
      run.current = mine;
      const isCurrent = () => run.current === mine;
      try {
        const context = output();
        if (context.state !== "running") await Promise.race([context.resume(), wait(1000)]);
        if (context.state !== "running") throw new Error("Ses çıkışı kapalı");
        const buffers = await Promise.all(list.map((wav) => context.decodeAudioData(wav.slice(0))));
        for (const [i, buffer] of buffers.entries()) {
          if (i) await wait(pause);
          if (!isCurrent()) return "stopped";
          setPlaying(i);
          const source = context.createBufferSource();
          mine.source = source;
          source.buffer = buffer;
          source.connect(context.destination);
          await new Promise((done) => {
            source.onended = done;
            source.start();
          });
          if (!isCurrent()) return "stopped";
        }
        stop();
        return "done";
      } catch {
        if (!isCurrent()) return "stopped";
        mine.source = null;
        stop();
        return "failed";
      }
    },
    [stop],
  );

  return { play, stop, playing };
}
