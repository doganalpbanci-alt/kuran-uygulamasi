/**
 * Öğrenme motorunun bütün sayıları. Dayanağı docs/OGRENME-YONTEMI.md; ayar
 * yalnızca burada değişir. Süreler saniye, aralıklar gündür.
 */
const EARLY = { isinma: 180, yeni: 240, okuma: 420, anlama: 0, dinleme: 60 };

export const SETTINGS = {
  // Bir günde verilebilecek en çok iş; ikinci ders de bunun içindedir.
  dayLimit: 900,
  shortLesson: 180,
  // Basamağa göre bölüm süreleri. Anlama 3. basamakta açılır; o zamana kadar
  // süresi okumadadır. 4. basamakta okuma ve anlama yaklaşık yarı yarıyadır.
  shares: {
    1: EARLY,
    2: EARLY,
    3: { isinma: 180, yeni: 240, okuma: 240, anlama: 180, dinleme: 60 },
    4: { isinma: 180, yeni: 180, okuma: 120, anlama: 360, dinleme: 60 },
  },
  // Bir adımın tahmini süresi. Harf adımı tek konum içindir (öge başına üç adım).
  seconds: { tanit: 12, harf: 8, hece: 8, kural: 12, kelime: 20, anlam: 15, dinle: 60 },

  // Müfredatın ders olarak açılan son basamağı.
  openStage: 3,

  newWordsPerDay: 4,
  newMeaningsPerDay: 3,
  ruleWordsPerReview: 5,
  // Kural tanıtımında gösterilen örnek; bunlar soruda çıkmaz.
  ruleIntroWords: 3,
  // Haftada bir ders yeni konusuzdur ve küçük bir ölçüm içerir.
  measureEveryDays: 7,

  // FSRS: hedef hatırlama oranı ve en uzun aralık.
  retention: 0.9,
  maxInterval: 180,
  // İki ayrı günde doğru yanıtlanana kadar her gün, "öğrendim" eşiğine kadar
  // en geç haftada bir sorulur (unutulan her öge de ertesi gün); yoksa eşik hiç ölçülemeden aralık açılabilir.
  startingInterval: 1,
  unlearnedInterval: 7,

  // Doğru ama bundan yavaş yanıt "zorlandım" sayılır.
  hardSeconds: 6,

  learned: {
    days: 2,
    accuracy: 0.9,
    letterSeconds: 3,
    ruleWords: 10,
    ruleRight: 9,
    meaningGapDays: 7,
    surahMeanings: 0.9,
  },

  // Birikim, bu kadar dersin tekrara ayrılan süresini aşınca yeni konu durur.
  backlogLessons: 3,
  // Gece yarısını geçen ders, son dokunuştan bu kadar saat sonrasına dek sürer.
  // Gece yarısından önce başlayan ders bitince yeni günün dersi de bu kadar bekler.
  resumeHours: 4,
  // Günlük ayrıntısı bu kadar gün tutulur; eskisi haftalık toplama iner.
  logDays: 120,
};
