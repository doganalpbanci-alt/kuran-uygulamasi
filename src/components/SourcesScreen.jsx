const GROUPS = [
  {
    title: "Arapça metin",
    items: [
      {
        name: "Türkiye yazımı (metin paketi)",
        source: "Diyanet İşleri Başkanlığı, Kur'an-ı Kerim Word dosyası",
        url: "https://kuran.diyanet.gov.tr/yayinlarimiz",
        permission:
          "Yayımlama izni alınmadı. Bu yüzden metin siteye ve kaynak koduna konmaz; yalnızca senin yüklediğin dosyadan, bu cihazda okunur.",
      },
      {
        name: "Medine yazımı, kelime zamanları, İngilizce mealler, tefsir",
        source: "quran.com",
        url: "https://quran.com",
        permission:
          "Verinin bu şekilde dağıtılması için izin netleşmedi; resmî kaynağa geçiş planlanıyor.",
      },
      {
        name: "Çapraz kontrol metni (uygulamada gösterilmez)",
        source: "Tanzil Projesi, Uthmani 1.1",
        url: "https://tanzil.net",
        permission: "Creative Commons Atıf 3.0; metin değiştirilmeden kullanılır.",
      },
    ],
  },
  {
    title: "Kelime bilgisi",
    items: [
      {
        name: "Kök, temel biçim ve sıklık",
        source:
          "Quranic Arabic Corpus 0.4, © 2011 Kais Dukes; mustafa0x/quran-morphology düzeltmeleriyle",
        url: "https://corpus.quran.com",
        permission: "GNU Genel Kamu Lisansı 3. Yalnızca gövde bilgisi alındı.",
        license: "GPL-3.0.txt",
      },
    ],
  },
  {
    title: "Yazı tipi",
    items: [
      {
        name: "Scheherazade New",
        source: "© 1994-2026 SIL Global",
        url: "https://software.sil.org/scheherazade/",
        permission: "SIL Açık Yazı Tipi Lisansı 1.1; değiştirilmeden kullanılır.",
        license: "OFL-ScheherazadeNew.txt",
      },
    ],
  },
  {
    title: "Öğren bölümü",
    items: [
      {
        name: "Tekrar zamanı hesabı (ts-fsrs)",
        source: "© 2026 Open Spaced Repetition",
        url: "https://github.com/open-spaced-repetition/ts-fsrs",
        permission: "MIT Lisansı.",
        license: "MIT-ts-fsrs.txt",
      },
    ],
  },
  {
    title: "Dualar ve zikirler",
    items: [
      {
        name: "Arapça hadis metinleri ve dereceleri",
        source: "Kütüb-i Sitte, hadith-api derlemesi",
        url: "https://github.com/fawazahmed0/hadith-api",
        permission: "Derleme kamu malı olarak sunulur (Unlicense).",
      },
      {
        name: "Türkçe anlamlar",
        source: "HadeethEnc.com",
        url: "https://hadeethenc.com/tr",
        permission: "Kısa alıntı; kaynağı her duanın altında yazar. Ayrıca izin alınmadı.",
      },
      {
        name: "Türkçe anlamlar",
        source: "Hısnu'l-Müslim, IslamHouse.com (çev. İsmail Yaşa)",
        url: "https://islamhouse.com/tr",
        permission: "Kısa alıntı; kaynağı her duanın altında yazar. Ayrıca izin alınmadı.",
      },
      {
        name: "Türkçe anlamlar ve okunuşlar",
        source: "İslam ve İhsan (Riyâzü's-Sâlihîn, Erkam Yayınları)",
        url: "https://www.islamveihsan.com",
        permission: "Kısa alıntı; kaynağı her duanın altında yazar. Ayrıca izin alınmadı.",
      },
    ],
  },
  {
    title: "Mealler ve sesler",
    items: [
      {
        name: "Türkçe mealler, okunuş ve Türkçe meal sesi",
        source: "Açık Kuran (quran.so)",
        url: "https://quran.so",
        permission: "İzin koşulları bu listede henüz doğrulanmadı.",
      },
      {
        name: "Tilavet kayıtları",
        source: "quran.com, everyayah.com, mp3quran.net; kayıtlar kârilere aittir",
        url: "https://everyayah.com",
        permission:
          "Kaynağın kendi adresinden çalınır; izin koşulları bu listede henüz doğrulanmadı.",
      },
    ],
  },
];

const linkClass = "text-teal-700 underline dark:text-gold-500";

/** Ayarlar'dan açılan "Kaynaklar ve izinler" ekranı. Ayrıntı: docs/KAYNAKLAR.md */
export default function SourcesScreen({ onBack }) {
  return (
    <div className="flex min-h-full flex-col px-5 py-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-teal-700 dark:text-gold-500"
        >
          ← Geri
        </button>
        <h1 className="text-base font-semibold text-ink-900 dark:text-cream-100">
          Kaynaklar ve izinler
        </h1>
        <span className="w-10" />
      </div>

      {GROUPS.map((group) => (
        <section
          key={group.title}
          className="mt-4 rounded-2xl border border-teal-600/15 p-4 dark:border-cream-200/15"
        >
          <h2 className="text-sm font-semibold text-ink-900 dark:text-cream-100">
            {group.title}
          </h2>
          {group.items.map((item) => (
            <div key={item.url + item.name} className="mt-3 text-xs leading-relaxed text-ink-700 dark:text-cream-200/80">
              <h3 className="text-sm text-ink-900 dark:text-cream-100">{item.name}</h3>
              <p>
                Kaynak:{" "}
                <a href={item.url} target="_blank" rel="noreferrer" className={linkClass}>
                  {item.source}
                </a>
              </p>
              <p>
                İzin: {item.permission}
                {item.license && (
                  <>
                    {" "}
                    <a
                      href={`${import.meta.env.BASE_URL}lisanslar/${item.license}`}
                      target="_blank"
                      rel="noreferrer"
                      className={linkClass}
                    >
                      Lisans metni
                    </a>
                  </>
                )}
              </p>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
