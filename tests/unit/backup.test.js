import { describe, expect, it, vi } from 'vitest'
import {
  BackupError,
  applyBackup,
  createBackup,
  getLastBackupDate,
  isBackupDue,
  parseBackup,
  readBackupFile,
  requestPersistence,
  summarize,
} from '../../src/lib/backup'
import { MemoryStorage } from './setup'

const RECORDS = {
  'quran-app:favorites': '[112,"255"]',
  'quran-app:bookmarks': '[{"key":"112:2","surahName":"İhlâs","preview":"“Allâh” 🔖"}]',
  'quran-app:completed-dates': '["2026-12-26","2026-12-27"]',
  'quran-app:prefs': '{ "fontSize":"xl" }', // boşluklar da korunmalı
  // Henüz var olmayan bir bölümün kaydı ve JSON olmayan bir değer.
  'quran-app:learn-progress': '{"harf":{"elif":3}}',
  'quran-app:ham-metin': 'düz metin\n\ud800',
}
const fill = (records) => {
  for (const [k, v] of Object.entries(records)) localStorage.setItem(k, v)
}
const edited = (text, change) => {
  const file = JSON.parse(text)
  change(file)
  return JSON.stringify(file)
}

describe('yedek alma ve geri yükleme', () => {
  it('boş cihaza yüklenince bütün anahtarlar birebir aynıdır', async () => {
    fill(RECORDS)
    localStorage.setItem('baska-uygulama', 'x')
    const text = await createBackup()
    const source = localStorage.dump()

    vi.stubGlobal('localStorage', new MemoryStorage())
    applyBackup(await parseBackup(text))
    delete source['baska-uygulama']
    expect(localStorage.dump()).toEqual(source)
    expect(localStorage.dump()).toMatchObject(RECORDS)
  })

  it('biçim sürümünü ve tarihi taşır', async () => {
    const file = JSON.parse(await createBackup(new Date('2026-12-28T07:00:00Z')))
    expect(file).toMatchObject({
      type: 'quran-app-backup', version: 1, createdAt: '2026-12-28T07:00:00.000Z',
    })
  })

  it('yedekte olmayan kaydı silmez, olanı değiştirir', async () => {
    fill({ 'quran-app:favorites': '[1]' })
    const text = await createBackup()
    fill({ 'quran-app:favorites': '[2,3]', 'quran-app:learn-progress': '{"a":1}' })
    applyBackup(await parseBackup(text))
    expect(localStorage.getItem('quran-app:favorites')).toBe('[1]')
    expect(localStorage.getItem('quran-app:learn-progress')).toBe('{"a":1}')
  })

  it('yazma yarıda başarısız olursa eski kayıtlara döner', async () => {
    fill({ ...RECORDS, 'quran-app:buyuk': 'x'.repeat(5000) })
    const backup = await parseBackup(await createBackup())

    vi.stubGlobal('localStorage', new MemoryStorage())
    fill({ 'quran-app:favorites': '[7]', 'quran-app:bookmarks': '[]', digeri: 'y' })
    const before = localStorage.dump()
    localStorage.quota = 1000
    const write = vi.spyOn(localStorage, 'setItem')
    expect(() => applyBackup(backup)).toThrow(/Mevcut kayıtların değişmedi/)
    expect(write.mock.calls[0]).toEqual(['quran-app:favorites', '[112,"255"]']) // gerçekten başlamıştı
    expect(localStorage.dump()).toEqual(before)
  })

  it('eski hâline de dönülemezse bunu gizlemez', async () => {
    fill({ 'quran-app:favorites': '[7]' })
    const backup = await parseBackup(await createBackup())
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('disk')
    })
    expect(() => applyBackup(backup)).toThrow(/eski hâline dönemedi/)
  })

  it('yedek üretilemezse alınmış gibi görünmez', async () => {
    vi.stubGlobal('crypto', {})
    await expect(createBackup()).rejects.toThrow()
    vi.unstubAllGlobals()
    vi.stubGlobal('localStorage', new MemoryStorage())
    expect(getLastBackupDate()).toBeNull()
  })
})

describe('geçersiz dosyalar', () => {
  const cases = {
    'yarım inmiş': (t) => t.slice(0, t.length / 2),
    'boş': () => '',
    'yabancı JSON': () => '{"112":{"1":2.5}}',
    'dizi': () => '[]',
    'null': () => 'null',
    'değeri değişmiş': (t) => t.replace('fontSize', 'fontSixe'),
    'kaydı eksik': (t) => edited(t, (f) => delete f.data['quran-app:favorites']),
    'yabancı anahtarlı': (t) => edited(t, (f) => (f.data.token = 'x')),
    'metin olmayan değerli': (t) => edited(t, (f) => (f.data['quran-app:favorites'] = [1])),
    'verisiz': (t) => edited(t, (f) => delete f.data),
    'tarihi bozuk': (t) => edited(t, (f) => (f.createdAt = 'dün')),
    'sürümsüz': (t) => edited(t, (f) => delete f.version),
    'daha yeni sürüm': (t) => edited(t, (f) => (f.version = 2)),
  }
  it.each(Object.keys(cases))('%s dosya reddedilir', async (name) => {
    fill(RECORDS)
    const text = await createBackup()
    const before = localStorage.dump()
    await expect(parseBackup(cases[name](text))).rejects.toThrow(BackupError)
    expect(localStorage.dump()).toEqual(before)
  })

  it('yeni sürümde güncelleme önerir', async () => {
    const text = edited(await createBackup(), (f) => (f.version = 2))
    await expect(parseBackup(text)).rejects.toThrow(/daha yeni bir sürüm/)
  })
  it('çok büyük dosyayı okumadan reddeder', async () => {
    const text = vi.fn()
    await expect(readBackupFile({ size: 1e9, text })).rejects.toThrow(BackupError)
    expect(text).not.toHaveBeenCalled()
  })
})

describe('hatırlatma', () => {
  const now = new Date('2026-12-28T10:00:00Z')
  it('kayıt yoksa ya da yalnızca ayar varsa sessizdir', () => {
    fill({ 'quran-app:prefs': '{"fontSize":"xl"}' })
    expect(isBackupDue(now)).toBe(false)
  })
  it('hiç yedek yoksa ve 30 günden eskiyse hatırlatır', () => {
    fill({ 'quran-app:favorites': '[1]' })
    expect(isBackupDue(now)).toBe(true)
    fill({ 'quran-app:last-backup': '"2026-11-29T10:00:00.000Z"' })
    expect(isBackupDue(now)).toBe(false)
    fill({ 'quran-app:last-backup': '"2026-11-27T10:00:00.000Z"' })
    expect(isBackupDue(now)).toBe(true)
  })
  it('bozuk tarih yedek yok sayılır', () => {
    fill({ 'quran-app:last-backup': '"dün"' })
    expect(getLastBackupDate()).toBeNull()
  })
  it('depolama kapalıysa Ayarlar ekranını düşürmez', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(isBackupDue(now)).toBe(false)
  })
})

it('özet bozuk kayıtları 0 sayar', () => {
  expect(summarize({ ...RECORDS, 'quran-app:bookmarks': '[{' })).toEqual({
    readDays: 2, favorites: 2, bookmarks: 0, routine: 0,
  })
})

describe('kalıcı saklama isteği', () => {
  const storage = (persisted, granted) => ({
    persisted: vi.fn(async () => persisted),
    persist: vi.fn(async () => granted),
  })
  it('verilmemişse ister, verilmişse yeniden sormaz', async () => {
    const asks = storage(false, true)
    vi.stubGlobal('navigator', { storage: asks })
    expect(await requestPersistence()).toBe(true)
    expect(asks.persist).toHaveBeenCalledOnce()

    const has = storage(true, true)
    vi.stubGlobal('navigator', { storage: has })
    expect(await requestPersistence()).toBe(true)
    expect(has.persist).not.toHaveBeenCalled()
  })
  it('desteklenmiyorsa hata vermez', async () => {
    vi.stubGlobal('navigator', {})
    expect(await requestPersistence()).toBeNull()
  })
})
