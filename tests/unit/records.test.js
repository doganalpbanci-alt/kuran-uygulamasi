import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getBookmarks, isBookmarked, removeBookmark, toggleBookmark } from '../../src/lib/bookmarks'
import { getFavoriteIds, isFavorite, toggleFavorite } from '../../src/lib/favorites'
import { getPrefs, updatePrefs } from '../../src/lib/prefs'
import { clearProgress, getProgress, saveProgress } from '../../src/lib/progress'
import { isInRoutine, routineItemsForTag, toggleRoutineTag } from '../../src/lib/routine'
import { localDateString, readJson, writeJson } from '../../src/lib/storage'
import {
  getCurrentStreak,
  getLast7Days,
  getLastReadDate,
  hasReadToday,
  markSurahCompleted,
} from '../../src/lib/streak'
import { getOverridesForSurah, setVerseStartTime } from '../../src/lib/sync'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-28T10:00:00+03:00'))
})
afterEach(() => vi.useRealTimers())

const readOn = (...dates) => writeJson('quran-app:completed-dates', dates)

describe('tarih', () => {
  it('UTC gününü değil yerel günü verir', () => {
    // İstanbul'da 29 Aralık 00:30, UTC'de hâlâ 28 Aralık.
    expect(localDateString(new Date('2026-12-28T21:30:00Z'))).toBe('2026-12-29')
  })
  it('ay ve günü iki haneye tamamlar', () => {
    expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('seri', () => {
  it('kayıt yokken 0', () => {
    expect(getCurrentStreak()).toBe(0)
    expect(hasReadToday()).toBe(false)
  })
  it('bugün okunmadıysa dünden sayar', () => {
    readOn('2026-12-26', '2026-12-27')
    expect(getCurrentStreak()).toBe(2)
  })
  it('bugün işaretlenince bir artar, ikinci işaret artırmaz', () => {
    readOn('2026-12-26', '2026-12-27')
    markSurahCompleted(112)
    markSurahCompleted(36)
    expect(getCurrentStreak()).toBe(3)
    expect(hasReadToday()).toBe(true)
    expect(getLastReadDate(112)).toBe('2026-12-28')
    expect(getLastReadDate(1)).toBeNull()
  })
  it('atlanan günde kopar', () => {
    readOn('2026-12-24', '2026-12-25', '2026-12-27')
    expect(getCurrentStreak()).toBe(1)
    readOn('2026-12-24', '2026-12-26')
    expect(getCurrentStreak()).toBe(0)
  })
  it('yıl değişiminde sürer', () => {
    vi.setSystemTime(new Date('2027-01-01T08:00:00+03:00'))
    readOn('2026-12-30', '2026-12-31', '2027-01-01')
    expect(getCurrentStreak()).toBe(3)
  })
  it('gece yarısından hemen sonra yeni güne yazar', () => {
    vi.setSystemTime(new Date('2026-12-29T00:05:00+03:00'))
    markSurahCompleted(112)
    expect(getLastReadDate(112)).toBe('2026-12-29')
  })
  it('son 7 günü eskiden yeniye verir', () => {
    readOn('2026-12-22', '2026-12-28')
    const days = getLast7Days()
    expect(days.map((d) => d.date)).toEqual([
      '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25',
      '2026-12-26', '2026-12-27', '2026-12-28',
    ])
    expect(days.map((d) => d.done)).toEqual([true, false, false, false, false, false, true])
  })
})

describe('favori', () => {
  it('ekler, çıkarır, diğerlerine dokunmaz', () => {
    toggleFavorite(112)
    toggleFavorite('255')
    expect(getFavoriteIds()).toEqual([112, '255'])
    toggleFavorite(112)
    expect(isFavorite(112)).toBe(false)
    expect(isFavorite('255')).toBe(true)
  })
})

describe('yer işareti', () => {
  it('önizlemesiyle eklenir ve kaldırılır', () => {
    toggleBookmark(112, 2, { surahName: 'İhlas', preview: 'önizleme' })
    toggleBookmark(112, 3)
    expect(getBookmarks()[0]).toEqual({
      key: '112:2', surahId: 112, verseNumber: 2,
      surahName: 'İhlas', preview: 'önizleme', createdAt: Date.now(),
    })
    toggleBookmark(112, 2)
    expect(isBookmarked(112, 2)).toBe(false)
    removeBookmark(112, 3)
    expect(getBookmarks()).toEqual([])
  })
})

describe('ilerleme', () => {
  it('sure başına saklanır ve yalnızca o sure silinir', () => {
    saveProgress(36, { verseNumber: 12 })
    saveProgress(67, { verseNumber: 3 })
    expect(getProgress(36).verseNumber).toBe(12)
    clearProgress(36, ['verseNumber'])
    expect(getProgress(36)).toBeNull()
    expect(getProgress(67).verseNumber).toBe(3)
  })
})

describe('ilerleme alanları', () => {
  it('dinleme biçimlerinin konumu birbirini silmez', () => {
    saveProgress(36, { verseNumber: 12 })
    saveProgress(36, { contTime: 81.5 })
    saveProgress(36, { mealTime: 40 })
    expect(getProgress(36)).toEqual({ verseNumber: 12, contTime: 81.5, mealTime: 40 })
  })
  it('biri bitince diğerlerinin konumu kalır', () => {
    saveProgress(36, { verseNumber: 12, mealTime: 40 })
    clearProgress(36, ['mealTime'])
    expect(getProgress(36)).toEqual({ verseNumber: 12 })
    clearProgress(36, ['verseNumber'])
    expect(getProgress(36)).toBeNull()
  })
  it('eski sürümün kaydını okur ve bozmadan günceller', () => {
    writeJson('quran-app:progress', { 36: { verseNumber: 7 }, 67: { verseNumber: 3 } })
    expect(getProgress(36).verseNumber).toBe(7)
    saveProgress(36, { contTime: 5 })
    expect(readJson('quran-app:progress')).toEqual({
      36: { verseNumber: 7, contTime: 5 }, 67: { verseNumber: 3 },
    })
  })
})

describe('rutin ve senkron', () => {
  it('son vakti de kaldırılan öğe listeden çıkar', () => {
    toggleRoutineTag('gece_rutini', 'quran', 67)
    toggleRoutineTag('sabah_rutini', 'quran', 67)
    toggleRoutineTag('gece_rutini', 'quran', '67')
    expect(isInRoutine('sabah_rutini', 'quran', 67)).toBe(true)
    expect(routineItemsForTag('gece_rutini')).toEqual([])
    toggleRoutineTag('sabah_rutini', 'quran', 67)
    expect(readJson('quran-app:daily-routine')).toEqual([])
  })
  it('ayet zamanları sure sure birikir', () => {
    setVerseStartTime(112, 1, 2.5)
    setVerseStartTime(112, 2, 4)
    expect(getOverridesForSurah(112)).toEqual({ 1: 2.5, 2: 4 })
    expect(getOverridesForSurah(1)).toEqual({})
  })
})

describe('ayarlar', () => {
  it('kayıtlı olmayan ayar varsayılana düşer, diğerleri korunur', () => {
    writeJson('quran-app:prefs', { fontSize: 'xl' })
    expect(getPrefs()).toMatchObject({ fontSize: 'xl', tab: 'arabic-meal' })
    updatePrefs({ tab: 'meal' })
    expect(getPrefs()).toMatchObject({ fontSize: 'xl', tab: 'meal' })
  })
})

describe('depolama', () => {
  it('bozuk kayıtta varsayılana döner', () => {
    localStorage.setItem('quran-app:favorites', '[112,')
    expect(getFavoriteIds()).toEqual([])
  })
  it('depolama doluyken uygulamayı düşürmez', () => {
    localStorage.quota = 0
    expect(() => toggleFavorite(112)).not.toThrow()
  })
})
