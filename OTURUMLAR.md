# Oturumlar

"Sıradaki handoff'tan devam et" denince: **Sıradaki** numaralı `handoff/HANDOFF-NN.md` açılır.

**Son tamamlanan:** 01 · **Sıradaki:** 02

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
| 02 | [Doğrulanmış metin ve kelime verisi](handoff/HANDOFF-02.md) | deploy | planlı |
| 03 | Öğrenme motoru | deploy | taslak |
| 04 | Okuma müfredatı Ar-Ge'si | yok | taslak |
| 05 | Harfler | deploy | taslak |
| 06 | Okuma kuralları | deploy | taslak |
| 07 | İlk sureleri okumak | deploy | taslak |
| 08 | İlk 127 kelimenin anlamları | yok | taslak |
| 09 | Sureyi anlayarak okumak | deploy | taslak |
| 10 | Tecvid | deploy | taslak |
| 11 | En sık 500 kelime | deploy | taslak |
| 12 | Dinleyerek anlama | deploy | taslak |
| 13 | Anlamaya yetecek dilbilgisi | deploy | taslak |
| E1 | quran.com verisini Content Sync'e geçirmek (kullanıcının hesabı gerekir) | deploy | taslak |

Durum: `planlı` · `taslak` · `aktif` · `bitti` · `ertelendi`.

## Ara işler
- [ ] "Kaldığı ayetten devam" çalışmıyor: `ArabicReader` `verseIndex` kaydediyor, `src/lib/progress.js` bu alanı atıyor (01'de bulundu; 02 ile birlikte düzeltilecek).
- [ ] `claude/01-deneme-kirik` dalı uzakta duruyor (silme isteği 403 aldı). Bilerek bozuk kod içerir, **birleştirilmez**; zararsızdır, kullanıcı isterse siler.
