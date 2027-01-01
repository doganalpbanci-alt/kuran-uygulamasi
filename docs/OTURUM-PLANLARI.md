# Oturum planları

## Her oturumda geçerli kurallar
- **Doğruluk kapısı:** Aşağıdakilerden biri sağlanmazsa yayın yapılmaz.

| İçerik | Kaynak | Kontrol |
|---|---|---|
| Arapça metin | Türkiye hattı: Diyanet mushafı | Her yayında otomatik, karakter karakter karşılaştırma; ayrıca Tanzil ile çapraz kontrol |
| Okuma ve tecvid kuralı | MEB ya da Diyanet yayını | Her kuralın yanında kaynak ve sayfa numarası |
| Kelime anlamı | En az iki bağımsız kaynak | Uyuşmayan anlam gizlenir, listeye alınır |
| Ses | Kâri ya da hoca kaydı | Yapay ses yasak; ses-kelime eşleşmesi test edilir |

- **Yapay zekâ içerik üretmez.** Oturumlar ayet, anlam ya da kural yazmaz; kaynaktan alır ve kaynağını kaydeder.
- **Bağımsız inceleme:** Her işi, onu yapmayan ayrı bir inceleme kontrol eder. Bulunan hatalar düzeltilmeden iş birleşmez.
- **"Bitti" kanıt ister:** Her ölçüt test çıktısı ya da ekran görüntüsüyle gösterilir. Biri eksikse oturum bitmemiştir.
- **Durma noktası:** Aynı sorunda iki deneme başarısızsa, para gerekiyorsa ya da kaynaklar çelişiyorsa oturum durur; önce ben bakarım, gerekirse sana sorarım.
- **Mevcut okuma ekranların bozulmaz.** Her oturum eski testleri de geçirir.
- **Hata bulunursa önce kapatılır.** Sen ya da hoca bir hata bildirince ilgili ders hemen gizlenir, sonra düzeltilir. Her yayında önceki sürüme dönüş yolu hazırdır.
- **Hoca işi hızlandırır, bekletmez.** Müsait değilse oturumlar sürer; hoca onayı gereken yer "hoca kontrolü bekliyor" diye işaretli kalır.

## Hoca nerede yardımcı olur
| Ne zaman | Ne yapar | Tahmini süre |
|---|---|---|
| 2. oturum | Türkiye yazımıyla gösterilen birkaç sayfaya bakar | 5 dk |
| 4. oturum | Ders sırasını okur; eksik harf ve hece seslerini kaydeder | 30 dk |
| 5, 7 ve 10. oturum sonu | Okuyuşunu dinler; yüz yüze ya da gönderdiğin kayıttan | Her biri 10-15 dk |
| 8. oturum | İlk 127 kelimenin anlam listesine bakar | 20 dk |

**Ses kayıtları:** Kâriler ayet okur; tek başına harf ve hece sesi onların kaydında bulunmaz. Hocanın kayıtları en çok bu boşluğu doldurur. Ses onun kişisel verisi olduğu için iki kural var:
- Kayıtlar herkese açık depoya konmaz; bir dosya olarak yalnızca senin telefonundaki uygulamaya yüklenir.
- Uygulamanın açık sürümüne girmesi ancak onun yazılı izniyle olur.

# Aşama 1: Temel

## 1. Test ve yedekleme
**Amaç:** Mevcut uygulamayı bozmadan geliştirebilmek.

**Yapılacaklar**
- Oturum düzenini ve bu planı depoya kurmak
- Ana ekran, sure okuma, ses, yer işareti ve ayarlar için otomatik testler
- Testler geçmeden yayını engelleyen kontrol
- Seri, favori, yer işareti ve ayarlar için "Yedekle / Geri yükle"
- Telefonun kayıtları kendiliğinden silmesine karşı kalıcı saklama isteği ve yedek hatırlatması
- Önceki sürüme dönüş yolunu kurup denemek

**Bitti sayılması için**
- [ ] Tek komut derleme, kod denetimi ve bütün testleri çalıştırıyor
- [ ] Bilerek bozulan bir deneme sürümünün yayını engelleniyor
- [ ] Yedek boş bir tarayıcıya yüklenince bütün kayıtlar aynen geri geliyor
- [ ] Önceki sürüme dönüş bir kez denenmiş ve çalışmış
- [ ] Mevcut ekranlarda görünür değişiklik yok (önce/sonra görüntüleri)

**Kapsam dışı:** Öğrenme ekranları.

**Senin testin:** Ayarlar'dan yedek al; serin ve yer işaretlerin yerinde mi bak.

## 2. Doğrulanmış metin ve kelime verisi
**Amaç:** Bütün derslerin dayanacağı, hatasızlığı ölçülen veri.

**Yapılacaklar**
- Arapça metni Türkiye'de kullanılan Diyanet yazımına geçirmek; Medine yazımını isteğe bağlı bırakmak
- Diyanet'in kendi Word dosyasını asıl kaynak almak; açık kaynaklı hazır kopyayı onunla karşılaştırmak
- Diyanet yazımını Tanzil ile çapraz kontrol etmek; elif dışında harf farkı görünen 42 ayeti tek tek açıklamak
- Kelimeleri farklı bölünen 393 ayette kelime, ses ve anlam eşleşmesini kurmak
- Metnin ve Diyanet yazı tipinin kullanım iznini netleştirmek; gerekirse izin isteme metni hazırlamak
- Her kelimeye kök, temel biçim, sıklık ve ses kaydı bağlamak
- Doğruluk kapısını yayın kontrolüne eklemek
- Kaynaklar ve izinler sayfası

**Bitti sayılması için**
- [ ] 6.236 ayetin tamamı Diyanet kaynağıyla birebir aynı
- [ ] Tanzil ile çapraz kontrolde açıklanmamış fark 0
- [ ] Bütün işaretler telefonda doğru görünüyor: çeker, secavend, med (basılı sayfayla yan yana görüntü)
- [ ] Tek bir harekesi değiştirilen deneme metni yakalanıyor ve yayın duruyor
- [ ] Kelime verisindeki 77.429 kelimenin tamamı Türkiye yazımındaki karşılığına bağlı
- [ ] 12 kâride kelime takibi hâlâ çalışıyor
- [ ] Yeni eklenen her verinin kaynağı ve izni yazılı

**Kapsam dışı:** Türkçe anlamlar (8. oturum).

**Senin testin:** Fâtiha'yı aç, evdeki mushafla yan yana koy; dinlerken kelime takibi doğru ilerliyor mu bak. Hocaya da göster.

## 3. Öğrenme motoru
**Amaç:** Günlük dersi kuran ve tekrar zamanını hesaplayan bölüm.

**Yapılacaklar**
- Ana ekrana "Öğren" girişi
- 15 dakikalık ders ve 3 dakikalık kısa ders akışı
- Aralıklı tekrar, "öğrendim" eşikleri, ara verince yükü yayma
- İlerlemeyi yedeğe eklemek; örnek içerik olarak yalnızca 1. harf grubu
- Her derste "Hata bildir" düğmesi; not yedek dosyasıyla bana gelir

**Bitti sayılması için**
- [ ] 60 günlük sanal kullanımda, atlanan günler dahil, günlük yük sınırı aşılmıyor
- [ ] Yarıda kapatılan ders kaldığı yerden sürüyor
- [ ] İnternetsizken metin, tekrar ve önceden indirilen sesler çalışıyor; eksik ses varsa ders bunu açıkça söylüyor
- [ ] İlerleme yedekten geri geliyor
- [ ] Telefon boyutunda bir ders baştan sona hatasız tamamlanıyor

**Kapsam dışı:** Bütün harfler, kelime dersleri.

**Senin testin:** İki gün üst üste ders yap; ikinci gün ilkinin tekrarı geliyor mu bak.

# Aşama 2: Okuma

## 4. Okuma müfredatı Ar-Ge'si
**Amaç:** Kod yazmadan önce ders ders ne öğretileceğini kesinleştirmek.

**Yapılacaklar**
- MEB ve Diyanet sıralarını karşılaştırmak, harf grubu sırasını şekil ve ses zorluğuyla sınamak
- Her ders için yeni bilgi, örnek kelimeler, kaynak sayfası ve ölçme sorusu
- Kelime sesleri için kâri kayıtları; tek harf ve hece sesleri için hocanın kayıtları
- Hocanın eldeki kayıtlarını incelemek; eksikler için hazır bir okuma listesi çıkarmak (28 harfin adı ve üç harekeli hâli, 112 kısa ses)
- İlk 11 surede tecvid gerektiren yerlerin listesi
- Hocaya verilecek tek sayfalık kontrol listesi

**Bitti sayılması için**
- [ ] 28 harf, 3 hareke, cezm, şedde, tenvin, med, çeker, elif-lâm, zamir ve hurûf-ı mukattaa bir derse atanmış
- [ ] Lâm-elif, hemzenin bütün yazılışları, yuvarlak te (ة) ve noktasız ye (ى) de bir derse atanmış
- [ ] Türkiye metnindeki işaretlerin tamamı bir derse ya da "nadir işaretler" sayfasına bağlı; açıkta kalan 0
- [ ] Örneklerin tamamı Türkiye yazımında; Medine yazımına özgü işaret 0
- [ ] Her dersteki örnek kelime yalnızca o ana kadar öğretilen bilgiyle okunuyor (otomatik kontrol)
- [ ] Her kuralın kaynağı ve sayfası yazılı; kaynaksız kural sayısı 0
- [ ] Her harf için en az 5 gerçek kelime kaydı bulunmuş ya da eksik açıkça listelenmiş

**Senden gereken:** Kontrol listesini ve okuma listesini hocaya iletmek, kayıtları bana ulaştırmak. Gecikirse harfler kârinin okuduğu kelimeler içinde duyurulur; hece sesleri sonradan eklenir.

## 5. Harfler
**Amaç:** 28 harfi her yazılışında tanımak ve seslerini ayırt etmek.

**Yapılacaklar**
- 7 harf grubunun dersleri; başta, ortada, sonda yazılış
- Harekeleri ilk gruptan itibaren vermek, böylece ilk günden gerçek hece okumak
- Karışan sesler için farklı kârilerle dinle-seç çalışması
- Kendini kaydet, kâri ya da hocayla art arda dinle (kayıt telefonda kalır)
- "Hocaya gönder": kaydını kendi seçtiğin uygulamayla paylaşmak; hocanın notunu işleyip o harfi yeniden sormak
- Hoca ses dosyasını telefona yüklemek

**Bitti sayılması için**
- [ ] 28 harfin bütün yazılışları ekranda doğru birleşiyor (görüntülerle)
- [ ] Bütün ses eşleşmeleri kontrol edilmiş; yanlış eşleşme 0
- [ ] Hocanın kaydından kesilen her ses, doğru harfle eşleştiği ikinci kez dinlenerek onaylanmış
- [ ] Hoca sesi depoda ve açık sitede yok; dosya yüklenmemişken dersler yine çalışıyor
- [ ] Kayıt ve karşılaştırma telefon boyutunda test edilmiş; son kontrol senin telefonunda
- [ ] Harf derslerinin tamamı (4. oturumdaki plan) uygulamada

**Senin testin:** İlk grubu bitir. **Buradan sonra her gün öğrenmeye başlarsın**, geliştirme arkada sürer.

**Senden gereken:** 28 harf bitince 1. hoca kontrolü.

## 6. Okuma kuralları
**Amaç:** Harekeli her kelimeyi heceleyerek okuyabilmek.

**Yapılacaklar**
- Cezm, şedde, tenvin, med harfleri ve uzatma işareti dersleri
- Heceye bölünmüş okuma, sonra bütün kelime
- Latin harfli okunuş desteği **konmaz** (P kararı, 1 Ocak 2027): kaynaklarda karşılığı yok, uydurulması gerekirdi

**Bitti sayılması için**
- [ ] Her kural için en az 20 gerçek kelimelik alıştırma var
- [ ] Hece bölmeleri kaynaktaki kurala göre test edilmiş; bağımsız kontrol edilen 100 kelimede hata 0
- [ ] Ölçme, derste gösterilmemiş kelimelerle yapılıyor

**Senin testin:** Üç dersi tamamla; açıklamalar hiç bilmeyen birine yetiyor mu söyle.

## 7. İlk sureleri okumak
**Amaç:** Kelimeden ayete, ayetten sureye geçmek.

**Yapılacaklar**
- Elif-lâm, zamir, Allah lafzı, okunmayan elif, hurûf-ı mukattaa, secavend (durak) işaretleri
- Fâtiha ve Fîl–Nâs için yavaş kâri takibi, tekrar ve hız basamakları
- Bu surelerde tecvid gerektiren yerleri işaretlemek: kural adı ezberlemeden, kâriyi taklit ederek doğru alışmak
- Hoca için hazırlık sayfası: hangi sure, neye bakılacak

**Bitti sayılması için**
- [ ] 11 surenin her kelimesi, hangi derslerde öğrenildiğiyle bağlantılı
- [ ] Bu surelerdeki bütün tecvid yerleri işaretli ve sesli; işaretsiz kalan 0
- [ ] Yavaş okuma takibi 11 surede doğru (uyuşmayan kelime 0)
- [ ] Aynı ayetin ilk ve son kaydı yan yana dinlenebiliyor

**Senden gereken:** 2. hoca kontrolü. **Burada en az 2 hafta durup kullanımını inceleriz.**

# Aşama 3: Anlama

## 8. İlk 127 kelimenin anlamları
**Amaç:** Fâtiha ve Fîl–Nâs surelerinin kelimelerini doğrulanmış Türkçe anlamlarla hazırlamak.

**Yapılacaklar**
- Her kelimeyi iki bağımsız kaynakla ve yayımlanmış meallerle karşılaştırmak
- Uyuşanlar, uyuşmayanlar ve bağlama göre değişenler listesi
- Türkçe köprü kelimeler ve anlamı kaymış olanlar
- Senin için sade bir onay sayfası

**Bitti sayılması için**
- [ ] 127 kelimenin tamamında kaynaklar kayıtlı
- [ ] İki kaynağın uyuşmadığı hiçbir anlam uygulamada görünmüyor
- [ ] 230 kelimelik 11 surede İngilizceye düşen ya da yan kelimeye kaymış anlam 0
- [ ] Bağımsız ikinci inceleme listenin tamamına bakmış

**Senden gereken:** Listeyi hocaya göstermek; Arapça anlam onun alanı değilse bilen birine sorabilir. Gecikirse uyuşan kelimeler "hoca kontrolü bekliyor" notuyla açılır.

## 9. Sureyi anlayarak okumak
**Amaç:** Okuduğun ve namazda duyduğun sureyi kelime kelime anlamak.

**Yapılacaklar**
- Kelime dersleri: ayet içinde, sesli, aralıklı tekrarla
- Kelime derslerini, okuma kuralları tamamlanınca açmak; önce açmak istersen ayarı sende
- Sure çalışma ekranı: dinle, kelimeye dokun, anlamı gör, kapat, hatırla
- Bilinen kelimeleri normal okuma ekranında hafifçe işaretlemek

**Bitti sayılması için**
- [ ] 127 kelimenin tamamı ders ve tekrar akışında
- [ ] Okuma kuralları bitmeden anlam dersi gelmiyor; sorulan her kelime okunabilen kelimelerden
- [ ] 11 surenin her birinde "kaç kelimesini biliyorum" oranı doğru hesaplanıyor
- [ ] Kelime anlamı ile meal ekranda karışmıyor; ikisi de kaynağını gösteriyor
- [ ] Eski okuma ekranı işaretler kapalıyken eskisiyle aynı

**Senin testin:** İhlâs suresini çalış, ertesi gün sesinden anlamını söylemeyi dene. **Burada ikinci kez durup sonuçlarına bakarız.**

# Aşama 4: Derinleşme

Bu aşamanın planları, ilk aşamaların sonuçlarına göre başlamadan önce gözden geçirilir.

## 10. Tecvid
**Amaç:** Temel tecvid kurallarını okurken tanımak ve uygulamak.

**Yapılacaklar**
- Diyanet sırası: medler, sakin nun ve tenvin, idgamlar, râ, kalkale, sakin mim
- Her kural için duy, bul, oku alıştırması
- Metinde isteğe bağlı renkli gösterim
- İsteğe bağlı kısa ders: Medine yazımını tanımak

**Bitti sayılması için**
- [ ] Her kuralın kaynağı, en az 10 örneği ve kâri sesi var
- [ ] Renkli gösterim 11 surede elle, 30. cüzde iki ayrı kaynakla karşılaştırılmış; açıklanmamış fark 0
- [ ] Renk açıkken de Arapça metin Diyanet kaynağıyla birebir aynı

**Senden gereken:** 3. hoca kontrolü.

## 11. En sık 500 kelime
**Amaç:** Kur'an'daki kelimelerin yaklaşık %78'ini tanımak.

**Yapılacaklar**
- İlk 127'nin üstüne 436 kelime, 8. oturumdaki doğrulama yöntemiyle
- Aynı kökten kelimeleri birlikte göstermek
- Gerçekçi kapsama göstergesi: "kelimelerin yüzde kaçı" ve "tamamını bildiğin ayetler" ayrı ayrı

**Bitti sayılması için**
- [ ] Yayındaki her anlam iki kaynaklı; uyuşmayanlar gizli ve listeli
- [ ] Rastgele 100 kelimelik bağımsız kontrolde yanlış anlam 0; çıkarsa parti geri alınıp yeniden kontrol edilir
- [ ] Kapsama oranı bağımsız ikinci hesapla aynı

## 12. Dinleyerek anlama
**Amaç:** Bakmadan dinlediğin sureyi takip edebilmek.

**Yapılacaklar**
- Dinleme basamakları: metinle, yalnız kelime ipucuyla, metinsiz
- "Sure paketi": seçtiğin surede %95 bilinen kelimeye ulaşmak için eksik kelimeler (ilk paketler Asr, Kadr, Mülk)
- Farklı kârilerle aynı ayeti tanıma

**Bitti sayılması için**
- [ ] Her sure paketi eksik kelimeleri doğru çıkarıyor ve %95 hedefini hesapla gösteriyor
- [ ] Metinsiz dinleme sorularının cevabı yayımlanmış mealden geliyor
- [ ] En az 3 sure paketi baştan sona çalışıyor

**Senin testin:** Bir paketi bitir, sureyi gözün kapalı dinle, konusunu anlat.

## 13. Anlamaya yetecek dilbilgisi
**Amaç:** Bildiğin kelimenin ek almış hâlini de tanımak.

**Yapılacaklar**
- "Onun, onlar, biz" gibi bitişik zamirler; "ve, ile, için" gibi ön ekler
- Geçmiş ve şimdiki zaman fiil kalıpları, çoğullar, isim tamlaması
- Terim ezberletmeden, bildiğin ayetlerden örneklerle

**Bitti sayılması için**
- [ ] Her konu yalnızca öğrenilmiş kelimelerle anlatılıyor
- [ ] Örneklerin çözümlemesi Quranic Arabic Corpus ile uyuşuyor; uyuşmayan 0
- [ ] Ölçme, derste görülmemiş ayetlerle yapılıyor

# Ayrı iş

## E1. quran.com verisini resmî yola geçirmek
**Amaç:** Verinin izin şartlarına uyması ve düzeltmelerin kendiliğinden gelmesi.

**Ne zaman:** 2. oturumdan sonra, sen ücretsiz geliştirici hesabını açınca. Diğer oturumları bekletmez.

**Bitti sayılması için**
- [ ] quran.com verisi deponun güncel hâlinde yok; haftalık otomatik yenileniyor
- [ ] Yenileme başarısız olursa uygulama son sağlam veriyle çalışıyor ve bana uyarı geliyor
- [ ] Açık Kuran verisinin izni netleşmiş ya da yerine geçecek kaynak önerilmiş
- [ ] Mevcut özelliklerde kayıp yok

**Senden gereken:** Hesap açmak. Erişim anahtarını sohbete yazmazsın; nereye gireceğini adım adım gösteririm.

# Projenin bütünü ne zaman başarılı
Yazılımın çalışması yetmez; asıl ölçü senin öğrenmendir.

| Ölçüt | Hedef | Nasıl ölçülür |
|---|---|---|
| Okuma | Hiç görmediğin 20 kelimeden en az 18'i doğru | Uygulama sorar, hoca dinler |
| Sure | Fâtiha ve Fîl–Nâs, hecelemeden | Hoca kontrolü |
| Anlama | 127 kelimenin en az %90'ı, 7 gün sonra | Tekrar kayıtları |
| Dinleme | Çalıştığın 3 surenin konusunu metinsiz anlatmak | Kendi sözlerinle, mealle karşılaştırma |
| Süreklilik | 8 haftanın en az 6'sında haftada 4 gün | Uygulama kaydı |
| Doğruluk | Yayında bilinen metin, anlam ya da kural hatası 0 | Doğruluk kapısı ve hoca notları |

Yazılım hazır ama bu ölçütler tutmuyorsa iş bitmiş sayılmaz: yöntemi değiştiririm.
