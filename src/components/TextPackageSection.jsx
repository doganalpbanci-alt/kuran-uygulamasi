import { useEffect, useRef, useState } from "react";
import { PackageError, getPackage, installPackage } from "../lib/packages";
import { getPrefs, updatePrefs } from "../lib/prefs";
import { requestPersistence } from "../lib/backup";

const NOTES = {
  none: "Ayetler Medine yazımıyla gösteriliyor. Türkiye'de basılan mushafların yazımı için metin paketini yükle.",
  missing:
    "Metin paketi bu cihazda yüklü değil; yedek dosyası paketi içermez. Paketi yeniden yükleyene kadar ayetler Medine yazımıyla gösterilir.",
  outdated:
    "Yüklü metin paketi uygulamanın bu sürümünde geçerli değil. Yeni paketi yükleyene kadar ayetler Medine yazımıyla gösterilir.",
  unchecked:
    "Metin paketi şu an denetlenemedi. İnternete bağlanıp uygulamayı yeniden aç; o zamana kadar ayetler Medine yazımıyla gösterilir.",
  damaged:
    "Metin paketi okunamadı. Paketi yeniden yükle; o zamana kadar ayetler Medine yazımıyla gösterilir.",
};

const SCRIPTS = [
  { id: "tr", label: "Türkiye yazımı", desc: "Türkiye'de basılan mushaflardaki gibi." },
  { id: "medina", label: "Medine yazımı", desc: "Arap ülkelerinde yaygın mushaflardaki gibi." },
];

/** Ayarlar'daki "Arapça yazımı" bölümü. */
export default function TextPackageSection() {
  const fileRef = useRef(null);
  const [pack, setPack] = useState(null);
  const [script, setScript] = useState(() => getPrefs().arabicScript);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { error, text }

  useEffect(() => {
    let cancelled = false;
    getPackage("metin").then((p) => !cancelled && setPack(p));
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = (id) => {
    updatePrefs({ arabicScript: id });
    setScript(id);
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // Aynı dosya yeniden seçilebilsin.
    if (!file) return;
    setMessage(null);
    setBusy(true);
    requestPersistence();
    try {
      await installPackage(file);
      setPack(await getPackage("metin"));
      choose("tr");
      setMessage({ text: "Metin paketi yüklendi. Ayetler Türkiye yazımıyla gösterilecek." });
    } catch (err) {
      setMessage({
        error: true,
        text: err instanceof PackageError ? err.message : "Paket yüklenemedi.",
      });
    }
    setBusy(false);
  };

  const ready = pack?.state === "ready";

  return (
    <section className="mt-4 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15">
      <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">
        Arapça yazımı
      </h2>

      {pack && !ready && (
        <p
          className={`mt-1 text-xs ${
            pack.state === "none"
              ? "text-ink-700/60 dark:text-cream-200/60"
              : "text-red-600 dark:text-red-400"
          }`}
        >
          {NOTES[pack.state]}
        </p>
      )}

      {ready && (
        <div className="mt-3 flex flex-col gap-1">
          {SCRIPTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => choose(s.id)}
              aria-pressed={script === s.id}
              className={`rounded-lg px-3 py-2 text-left transition ${
                script === s.id
                  ? "bg-teal-600 text-cream-50"
                  : "text-ink-900 hover:bg-teal-600/10 dark:text-cream-100"
              }`}
            >
              <span className="flex items-center justify-between text-sm">
                {s.label}
                {script === s.id && <span aria-hidden="true">✓</span>}
              </span>
              <span
                className={`mt-0.5 block text-xs ${
                  script === s.id
                    ? "text-cream-100/80"
                    : "text-ink-700/60 dark:text-cream-200/50"
                }`}
              >
                {s.desc}
              </span>
            </button>
          ))}
        </div>
      )}

      {pack && (
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current.click()}
          className="mt-3 rounded-full border border-teal-600/30 px-4 py-1.5 text-sm text-teal-700 disabled:opacity-50 dark:border-cream-200/30 dark:text-cream-100"
        >
          {busy ? "Denetleniyor…" : ready ? "Başka paket yükle" : "Metin paketini yükle"}
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFile}
        aria-label="Metin paketi seç"
        className="hidden"
      />

      {ready && (
        <p className="mt-2 text-xs text-ink-700/60 dark:text-cream-200/60">
          Yüklü paket: {pack.version}. Paket yalnızca bu cihazda durur ve
          yedeğe girmez; dosyasını sakla.
        </p>
      )}

      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-3 text-xs ${
            message.error
              ? "text-red-600 dark:text-red-400"
              : "text-teal-700 dark:text-gold-500"
          }`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
