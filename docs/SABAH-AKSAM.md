# Sabah ve akşam duaları

Ekran: 📿 → Sabah Duaları / Akşam Duaları. Veri: `src/data/daily-recitations.json` (`adhkar` listesi sırayı
ve tekrar sayısını, `items` metni, kaynağı ve dereceyi taşır). Araştırma: 2027-01-01.

## Kabul ölçütü
- Hadis, duanın **sabah ya da akşam** okunduğunu açıkça söylemeli.
- Derecesi sahih ya da hasen olmalı. Âlimlerin ayrıldığı rivayet "Tartışmalı" diye işaretlenir ve listenin
  sonunda durur; yalnızca uygulamada önceden bulunan üç dua bu durumdadır, yeni tartışmalı dua eklenmedi.
- Zayıf rivayet bu listeye girmez (birim testi denetler).

## Metinler nereden
- **Arapça:** hadis kitabının metninden (fawazahmed0/hadith-api) programla kesildi; virgüller sonradan kondu.
  Hâkim ve Ahmed rivayetleri Hısnu'l-Müslim'in Arapçasıyla karşılaştırıldı. Denetim:
  `node scripts/verify-adhkar.mjs`.
- **Anlam:** her yeni duanın `meaningSource` alanında. Müslim 2723'ün kaynaktaki çevirisi akşam lafzınadır;
  sabah için yalnızca "akşam/gece" yerine "sabah/gün" yazıldı. Arapçaya uysun diye "Allahım" yerine "Rabbim"
  dendi, kaynağın atladığı ikinci "Rabbim" eklendi.
- **Okunuş:** Mülk, Hz. Ebû Bekir ve "Allahümme bike" duaları Erkam/HadeethEnc okunuşundan; ötekiler
  harekeli Arapçadan çevrildi. Uygulamanın yazımına uyarlandı.
- **Müslim 2723 sabah lafzı:** Müslim, sabah için "aynısını 'asbahnâ' diye söylerdi" der; "bu günün hayrını"
  diye süren tam metin Hısnu'l-Müslim'dedir (77).
- **Fıtrat duası:** rivayet akşamı da anar, ama akşam için ayrı bir lafız nakletmez. Bu yüzden yalnızca sabahtadır.

## Bilerek eklenmeyenler
| Dua | Neden |
|---|---|
| Hasbiyallâhu lâ ilâhe illâ hû (7 defa), Ebû Dâvûd 5081 | Derece çok ayrışıyor: Elbânî mevzû, başkaları sahâbî sözü olarak ceyyid |
| Allâhümme innî asbahtü üşhidüke (4 defa), Ebû Dâvûd 5069, 5078 | Tartışmalı |
| Allâhümme mâ asbaha bî min ni'metin, Ebû Dâvûd 5073 | Elbânî: zayıf |
| Asbahnâ… fethahû ve nasrahû, Ebû Dâvûd 5084 | Elbânî: zayıf |
| Hemm ve hazen duasının sabah-akşam rivayeti, Ebû Dâvûd 1555 | Zayıf; duanın kendisi Buhârî'de vakitsiz olarak sahihtir ve uygulamada vardır |
| Mü'min suresinin başı + Âyetü'l-Kürsî, Tirmizî 2879 | Zayıf |
| Haşr suresinin son üç âyeti, Tirmizî 2922 | Zayıf; "Günlük Okumalar"da derecesi yazılarak duruyor |
| Sabah ve akşam 10 salavat | Eldeki kaynaklardan doğrulanamadı |

## Önceki sürümde düzeltilenler
- Korunma, afiyet ve rıza duaları yalnızca "Sabah" görünüyordu; rivayetler sabah ve akşamdır.
- Âyetü'l-Kürsî'nin sabah okunuşu eksikti. İhlâs-Felâk-Nâs'ın kaynağı uykudan önceki hadisti; sabah-akşam hadisi eklendi.
- Haşr'ın son üç âyeti sahih listesinde derecesiz duruyor ve "namaz sonrası" deniyordu; hadis sabah ve akşam der.
- Rıza duasının fazileti Tirmizî'de olmayan "kıyamet günü" sözünü taşıyordu; bu söz İbn Mâce ve Ahmed'dedir.

## Kayıt
`quran-app:adhkar` = `{ day, sabah: { kimlik: sayı }, aksam: { kimlik: sayı } }`. Gün 03.00'te döner; yalnızca
o gün tutulur. Yedeğe girer ama tek başına yedek hatırlatması çıkarmaz.
