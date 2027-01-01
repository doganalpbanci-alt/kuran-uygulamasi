import { RATE, SoundError, decode } from "./sounds.js";

/** Kendi sesini kaydetme. Kayıt cihazda kalır; bu dosyada ağ isteği yoktur. */
export const MAX_SECONDS = 15;
export const MAX_VERSE_SECONDS = 60;

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

const MESSAGES = {
  NotAllowedError: "Mikrofon izni verilmedi. Derse kayıtsız devam edebilirsin; izni tarayıcının site ayarlarından açabilirsin.",
  NotFoundError: "Mikrofon bulunamadı. Derse kayıtsız devam edebilirsin.",
};

/**
 * Kaydı başlatır: { stop, cancel }. stop() kaydın örneklerini (24 kHz) döner.
 * Hata kullanıcıya gösterilebilen SoundError'dır.
 */
export async function startRecording() {
  let stream;
  let recorder;
  const session = navigator.audioSession;
  const before = session?.type;
  const release = () => {
    stream?.getTracks().forEach((t) => t.stop());
    if (session) session.type = before;
  };
  const parts = [];
  let ended;
  try {
    if (session) session.type = "play-and-record";
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream);
    recorder.addEventListener("dataavailable", (e) => parts.push(e.data));
    ended = new Promise((done) => recorder.addEventListener("stop", done));
    recorder.start();
  } catch (err) {
    release();
    throw new SoundError(MESSAGES[err?.name] ?? "Kayıt başlatılamadı. Derse kayıtsız devam edebilirsin.");
  }
  const finish = async () => {
    if (recorder.state !== "inactive") recorder.stop();
    await ended;
    release();
  };
  return {
    cancel: finish,
    async stop() {
      await finish();
      try {
        const samples = await decode(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer());
        if (samples.length > RATE / 10) return samples;
      } catch {
        // Aşağıdaki hata gösterilir.
      }
      throw new SoundError("Kayıt alınamadı. Yeniden deneyebilir ya da kayıtsız devam edebilirsin.");
    },
  };
}
