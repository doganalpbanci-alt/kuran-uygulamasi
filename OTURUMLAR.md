# Oturumlar

"Sıradaki handoff'tan devam et" denince: **Sıradaki** numaralı `handoff/HANDOFF-NN.md` açılır.

**Son tamamlanan:** 07 · **Sıradaki:** 08 (kullanıcı 2 Ocak 2027'de onayladı; yalnızca veri hazırlığı). 09'dan önce en az 2 haftalık kullanım durağı var. (02 yalnızca Word karşılaştırmasını bekliyor; P oturumunda yapılacak)

## Yön
Uygulamaya "Öğren" bölümü ekleniyor: önce Kur'an yazısını okumak, sonra okuduğunu ve dinlediğini
anlamak. Sıra: güven temeli ve doğrulanmış veri → okuma → anlama → derinleşme. Mevcut okuma
ekranları bozulmaz. Oturumların tam planı ve "bitti" ölçütleri:
[docs/OTURUM-PLANLARI.md](docs/OTURUM-PLANLARI.md); öğretim yöntemi:
[docs/OGRENME-YONTEMI.md](docs/OGRENME-YONTEMI.md).

| No | Oturum | Riskli adım | Durum |
|---|---|---|---|
| 00 | [Oturum düzeni ve plan](handoff/HANDOFF-00.md) | yok | bitti |
| 01 | [Test ve yedekleme](handoff/HANDOFF-01.md) | deploy | bitti |
| 02 | [Doğrulanmış metin ve kelime verisi](handoff/HANDOFF-02.md) | deploy | aktif |
| 03 | [Öğrenme motoru](handoff/HANDOFF-03.md) | deploy | bitti |
| 04 | [Okuma müfredatı Ar-Ge'si](handoff/HANDOFF-04.md) | yok | bitti |
| 05 | [Harfler](handoff/HANDOFF-05.md) | deploy | bitti |
| 06 | [Okuma kuralları](handoff/HANDOFF-06.md) | deploy | bitti |
| 07 | [İlk sureleri okumak](handoff/HANDOFF-07.md) | deploy | bitti |
| 08 | [İlk 127 kelimenin anlamları](handoff/HANDOFF-08.md) | yok | aktif |
| 09 | Sureyi anlayarak okumak | deploy | taslak |
| 10 | Tecvid | deploy | taslak |
| 11 | En sık 500 kelime | deploy | taslak |
| 12 | Dinleyerek anlama | deploy | taslak |
| 13 | Anlamaya yetecek dilbilgisi | deploy | taslak |
| E1 | quran.com verisini Content Sync'e geçirmek (kullanıcının hesabı gerekir) | deploy | taslak |

Durum: `planlı` · `taslak` · `aktif` · `bitti` · `ertelendi`.

## Ara işler
- [ ] Site ve depo yalnız kullanıcıya açılıyor (1 Ocak 2027 kararı; P oturumu): `docs/YAYIN.md` → "Yalnız kullanıcıya açık site". Kapı hazır, Cloudflare hesabı ve taşıma bekliyor.
- [x] 05'te yapıldı: elif sorusunda sorulan biçim ile doğru seçenek aynı görünüyor; okuma adımında "Hatırladım" yerine "Okudum" gibi okumaya uygun yanıtlar gerekir.
- [x] "Kaldığı ayetten devam" çalışmıyordu; 02'de düzeltildi.
- [ ] Yazı tipi ayarı etkisiz: Tailwind 4'te `font-[var(--font-reading)]` ve `font-[var(--font-arabic)]` yazı tipini değil kalınlığı ayarlıyor, doğrusu `font-(family-name:--font-…)` (02'de bulundu; görünümü değiştireceği için P'ye bırakıldı).
- [ ] `claude/01-deneme-kirik` dalı uzakta duruyor (silme isteği 403 aldı). Bilerek bozuk kod içerir, **birleştirilmez**; zararsızdır, kullanıcı isterse siler.
