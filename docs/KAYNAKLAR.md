# Kaynaklar ve izinler

Uygulamadaki karşılığı: Ayarlar → Kaynaklar ve izinler (`src/components/SourcesScreen.jsx`).
Alıntılar 2026-12-28'de kaynağın kendi sayfasından okundu. Bu bir hukuk görüşü değildir.

## 02. oturumda verilen kararlar

| Veri | Karar | Dayanak |
|---|---|---|
| **Diyanet yazımlı metin** | Depoya, siteye ve testlere konmaz. Kullanıcının kendi indirdiği Word dosyasından yerelde paket üretilir, yalnızca kendi telefonuna yüklenir. | Yayın izni bulunamadı. FSEK (5846) Ek Madde 8: veri tabanı yapımcısı, içeriğin "önemli bir kısmının veya tamamının" aktarılmasını, dağıtılmasını ve topluma iletilmesini yasaklayabilir. 633 sayılı Kanun: Mushafları İnceleme ve Kıraat Kurulunun "onay ve mührü bulunmayan … elektronik ortamda hazırlanan Kur'an-ı Kerimler basılamaz ve yayımlanamaz". |
| **Açık kopya** (`alperenugus/Kuran`) | Yalnızca yerelde çapraz kontrol ve ayet sınırı için; commit edilmez. | README'si metni Diyanet'in çevrimiçi mushaf sayfalarından aldığını söyler; CC BY 4.0'ı yalnızca "dataset structure, encodings, scripts and PDF layout" için verir. Diyanet'in izninden söz etmez. |
| **Tanzil Uthmani 1.1** | Yalnızca yerelde çapraz kontrol için; commit edilmez. | CC BY 3.0: "Permission is granted to copy and distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED" (dosyanın kendi bildirimi). |
| **Quranic Arabic Corpus 0.4** (`mustafa0x/quran-morphology`) | Kök, temel biçim ve sıklık `src/data/kelime.json` içinde, GPLv3 bildirimiyle ayrı dosyada. Ayet metni yok; temel biçim ve kökler Arapça yazılıdır ve bu kaynaktandır. | Kaynak sayfası "License: GNU General Public License" der ve GPL 3 metnine bağlanır. Aynı bildirimdeki "CHANGING IT IS NOT ALLOWED" cümlesi için GPLv3 md. 7'ye dayanıldı: lisansın üstüne eklenen kısıt kaldırılabilir. Bildirimin "works derived from" ifadesi de türetilmiş işi öngörür. |
| **Shaikh Hamdullah Mushaf yazı tipi** | Depoya ve pakete konmaz. | Dosyanın içindeki lisans: "property of Muhammet Abay. You may not be reproduced, modified without the express written approval". |
| **Scheherazade New 4.500** | `src/assets/` içinde, değiştirilmeden (alt küme ya da biçim dönüşümü yok; "Scheherazade" adı saklıdır). | SIL Open Font License 1.1, `public/lisanslar/`. |

## Sabah ve akşam duaları (2027-01-01)

| Veri | Kullanım | İzin |
|---|---|---|
| fawazahmed0/hadith-api | Kütüb-i Sitte'nin Arapça metni ve dereceleri | Unlicense (kamu malı) |
| HadeethEnc.com, IslamHouse Hısnu'l-Müslim (çev. İsmail Yaşa), islamveihsan.com (Riyâzü's-Sâlihîn, Erkam) | Sekiz kısa duanın Türkçe anlamı ve bazı okunuşlar | Ayrı izin alınmadı; kısa alıntı, kaynağı her duanın altında yazılı |

Seçim, dereceler ve elenenler: `docs/SABAH-AKSAM.md`.

## Daha önceden gelenler
quran.com verisinin izni bilinen bir sorundur (E1 işi). Açık Kuran, everyayah ve mp3quran'ın izin
koşulları doğrulanmadı.

## Sürümler
Kesin adres ve SHA-256 özetleri: `scripts/lib/sources.mjs`. `node scripts/fetch-sources.mjs` indirir
ve doğrular (`.cache/kaynak`, depoya girmez). Kelime verisi `node scripts/build-words.mjs` ile üretilir.
