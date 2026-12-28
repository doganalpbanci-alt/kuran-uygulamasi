import { useCallback, useEffect, useRef } from "react";

const SAVE_EVERY_MS = 5000;

/**
 * Dinlenen yeri kaydeder: çalarken 5 saniyede bir, ayrıca duraklatınca,
 * ekrandan çıkınca, ses dosyası değişince ve uygulama arka plana gidince.
 *
 * position: kaydedilecek konum ya da null (henüz kaydedilecek bir şey yok).
 * source değişince eski kaynağın son konumu yazılır.
 * Dönen forget(): ses bitince bekleyen konumu unutturur ki silinen kayıt
 * geri gelmesin.
 */
export function useSavedPosition({ position, currentTime, isPlaying, source, save }) {
  const pending = useRef(null);
  const savedAt = useRef(0);

  const flush = useCallback(() => {
    if (!pending.current) return;
    save(pending.current);
    pending.current = null;
    savedAt.current = Date.now();
  }, [save]);

  useEffect(() => {
    pending.current = position();
    if (Date.now() - savedAt.current >= SAVE_EVERY_MS) flush();
    // Konum yalnızca süre ilerleyince değişir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime]);

  useEffect(() => {
    if (!isPlaying) flush();
  }, [isPlaying, currentTime, flush]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, [source, flush]);

  return useCallback(() => {
    pending.current = null;
  }, []);
}
