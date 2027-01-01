import { useRef, useState } from "react";
import {
  BackupError,
  applyBackup,
  createBackup,
  getLastBackupDate,
  isBackupDue,
  readBackupFile,
  recordBackup,
  requestPersistence,
  summarize,
} from "../lib/backup";
import { teacherStatus } from "../lib/learn/sounds";
import { getPackage } from "../lib/packages";
import { localDateString } from "../lib/storage";

const ROWS = [
  ["readDays", "Okunan gün"],
  ["favorites", "İşaretlenen sure"],
  ["bookmarks", "Yer işareti"],
  ["routine", "Rutin öğesi"],
];
const LEARN_ROW = ["learned", "Öğren: çalışılan öge"];

const formatDate = (date) =>
  date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const errorText = (err) =>
  err instanceof BackupError
    ? err.message
    : "Bir sorun oluştu. Mevcut kayıtların değişmedi.";

function download(text) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `kuran-yedek-${localDateString()}.json`;
  a.click();
  // Bazı telefonlar dosyayı tıklamadan sonra okuyor; adres hemen kapatılmıyor.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Ayarlar'daki "Yedekleme" bölümü. */
export default function BackupSection({ onRestored }) {
  const fileRef = useRef(null);
  // Onay bekleyen yedek: { createdAt, data, theirs, mine }
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState(null); // { error, text }

  const lastBackup = getLastBackupDate();

  const handleBackup = async () => {
    setPending(null);
    requestPersistence();
    try {
      const { text, createdAt } = await createBackup();
      download(text);
      recordBackup(createdAt);
      setMessage({
        text: "Yedek dosyası indiriliyor. İndiğini kontrol et; telefonun dışında bir yerde de saklaman iyi olur.",
      });
    } catch {
      setMessage({ error: true, text: "Yedek dosyası oluşturulamadı." });
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // Aynı dosya yeniden seçilebilsin.
    if (!file) return;
    setMessage(null);
    setPending(null);
    try {
      const backup = await readBackupFile(file);
      setPending({
        ...backup,
        theirs: summarize(backup.data),
        mine: summarize(),
      });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
  };

  const handleRestore = async () => {
    try {
      applyBackup(pending);
      onRestored();
      const { state } = await getPackage("metin");
      const { missing } = await teacherStatus();
      setMessage({
        text: [
          "Kayıtların geri yüklendi.",
          state === "missing" &&
            "Metin paketi yedekte bulunmaz ve bu cihazda yüklü değil; aşağıdaki Arapça yazımı bölümünden yeniden yükle.",
          missing.length > 0 &&
            "Hoca kaydının sesi yedekte bulunmaz; aynı dosyayı Öğren sesleri bölümünden yeniden yükle, onayların geri gelir.",
        ]
          .filter(Boolean)
          .join(" "),
      });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
    setPending(null);
  };

  return (
    <section className="mt-6 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15">
      <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">
        Yedekleme
      </h2>
      <p className="mt-1 text-xs text-ink-700/60 dark:text-cream-200/60">
        Serin, işaretlediklerin, yer işaretlerin, rutinin ve ayarların yalnızca
        bu cihazda durur. Yedek hepsini tek dosyada toplar; indirilen sesler,
        hocanın ve senin ses kayıtların ve metin paketi dahil değildir.
      </p>
      <p className="mt-2 text-xs text-ink-700/60 dark:text-cream-200/60">
        {lastBackup
          ? `Son yedek: ${formatDate(lastBackup)}.`
          : "Henüz yedek alınmadı."}
        {isBackupDue() && " Yeni bir yedek almak iyi olur."}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleBackup}
          className="rounded-full bg-teal-600 px-4 py-1.5 text-sm text-cream-50"
        >
          Yedekle
        </button>
        <button
          type="button"
          onClick={() => fileRef.current.click()}
          className="rounded-full border border-teal-600/30 px-4 py-1.5 text-sm text-teal-700 dark:border-cream-200/30 dark:text-cream-100"
        >
          Geri yükle
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFile}
          aria-label="Yedek dosyası seç"
          className="hidden"
        />
      </div>

      {pending && (
        <div className="mt-3 rounded-xl bg-teal-600/5 px-4 py-3 text-sm text-ink-900 dark:bg-white/5 dark:text-cream-100">
          <p>{formatDate(new Date(pending.createdAt))} tarihli yedek</p>
          <table className="mt-2 w-full text-xs">
            <thead>
              <tr className="text-ink-700/60 dark:text-cream-200/60">
                <td />
                <th scope="col" className="text-right font-normal">
                  Şu an
                </th>
                <th scope="col" className="text-right font-normal">
                  Yedekte
                </th>
              </tr>
            </thead>
            <tbody>
              {("learned" in { ...pending.mine, ...pending.theirs }
                ? [...ROWS, LEARN_ROW]
                : ROWS
              ).map(([id, label]) => (
                <tr key={id}>
                  <th scope="row" className="py-0.5 text-left font-normal">
                    {label}
                  </th>
                  <td className="text-right">{pending.mine[id] ?? 0}</td>
                  <td className="text-right">{pending.theirs[id] ?? "değişmez"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-ink-700/60 dark:text-cream-200/60">
            Yedekteki kayıtlar ve ayarlar şu ankilerin yerine geçer; yedekte
            hiç bulunmayanlar olduğu gibi kalır. Bu işlem
            geri alınamaz; şu anki kayıtların önemliyse önce onları yedekle.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleRestore}
              className="rounded-full bg-teal-600 px-4 py-1.5 text-sm text-cream-50"
            >
              Bu yedeği yükle
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-full border border-teal-600/30 px-4 py-1.5 text-sm text-teal-700 dark:border-cream-200/30 dark:text-cream-100"
            >
              Vazgeç
            </button>
          </div>
        </div>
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
