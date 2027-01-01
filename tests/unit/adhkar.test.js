import { describe, expect, it } from 'vitest'
import data from '../../src/data/daily-recitations.json'
import {
  adhkarDay,
  adhkarItems,
  countAdhkar,
  getAdhkarCounts,
  resetAdhkar,
} from '../../src/lib/adhkar'
import { isBackupDue } from '../../src/lib/backup'
import { DAILY_RECITATIONS, gradeLabel, isItemReady } from '../../src/lib/dailyRecitations'

const KEY = 'quran-app:adhkar'
const morning = new Date(2027, 0, 5, 7, 0)

describe('sabah/akşam verisi', () => {
  it('her satır var olan, okunabilir ve bir kez geçen bir öğeyi gösterir', () => {
    const ids = data.adhkar.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const ref of data.adhkar) {
      const item = DAILY_RECITATIONS.find((i) => i.id === ref.id)
      expect(item, ref.id).toBeDefined()
      expect(isItemReady(item), ref.id).toBe(true)
      expect(ref.sabah || ref.aksam, ref.id).toBeGreaterThan(0)
    }
  })

  it('her dua kaynağını ve derecesini taşır; zayıf hadis listeye girmez', () => {
    for (const { id } of data.adhkar) {
      const item = DAILY_RECITATIONS.find((i) => i.id === id)
      expect(item.source, id).toBeTruthy()
      expect(gradeLabel(item), id).not.toBeNull()
      expect(item.gradeNote, id).toBeTruthy()
      expect(item.grade, id).not.toBe('zayif')
    }
  })

  it('vakit etiketleri listeyle çelişmez', () => {
    for (const ref of data.adhkar) {
      const { tags } = DAILY_RECITATIONS.find((i) => i.id === ref.id)
      expect(tags.includes('sabah_rutini'), ref.id).toBe(Boolean(ref.sabah))
      expect(tags.includes('gece_rutini'), ref.id).toBe(Boolean(ref.aksam))
    }
  })

  it('derecesi tartışmalı olanlar listenin sonundadır', () => {
    const grades = data.adhkar.map(({ id }) => DAILY_RECITATIONS.find((i) => i.id === id).grade)
    const first = grades.indexOf('ihtilafli')
    expect(grades.slice(first).every((g) => g === 'ihtilafli')).toBe(true)
  })

  it('akşam lafzı farklı olan dua akşam kendi metniyle gelir', () => {
    const text = (period) =>
      adhkarItems(period).find(({ item }) => item.id === 'sabah-aksam-mulk-duasi').text
    expect(text('sabah').transliteration).toMatch(/^Asbahnâ/)
    expect(text('aksam').transliteration).toMatch(/^Emseynâ/)
    for (const { text: t, item } of [...adhkarItems('sabah'), ...adhkarItems('aksam')]) {
      if (item.type !== 'dhikr') continue
      for (const field of ['arabic', 'transliteration', 'meaning']) expect(t[field], item.id).toBeTruthy()
    }
  })
})

describe('sayaç', () => {
  it('hedefte durur, sıfırlanır, vakitler birbirine karışmaz', () => {
    for (let i = 0; i < 5; i++) countAdhkar('sabah', 'korunma-duasi', 3, morning)
    expect(getAdhkarCounts(morning).sabah['korunma-duasi']).toBe(3)
    expect(getAdhkarCounts(morning).aksam).toEqual({})
    resetAdhkar('sabah', 'korunma-duasi', morning)
    expect(getAdhkarCounts(morning).sabah['korunma-duasi']).toBe(0)
  })

  it('gün 03.00te döner', () => {
    expect(adhkarDay(new Date(2027, 0, 6, 2, 59))).toBe('2027-01-05')
    expect(adhkarDay(new Date(2027, 0, 6, 3, 0))).toBe('2027-01-06')
    countAdhkar('aksam', 'korunma-duasi', 3, new Date(2027, 0, 5, 20, 0))
    expect(getAdhkarCounts(new Date(2027, 0, 6, 1, 0)).aksam['korunma-duasi']).toBe(1)
    expect(getAdhkarCounts(new Date(2027, 0, 6, 5, 0)).aksam).toEqual({})
  })

  it('bozuk kayıt ekranı düşürmez', () => {
    for (const raw of ['{', 'null', '[]', '{"day":"2027-01-05","sabah":null,"aksam":[]}']) {
      localStorage.setItem(KEY, raw)
      expect(getAdhkarCounts(morning)).toEqual({ day: '2027-01-05', sabah: {}, aksam: {} })
    }
  })

  it('depolama doluyken de sayar', () => {
    localStorage.quota = 0
    countAdhkar('sabah', 'korunma-duasi', 3, morning)
    expect(countAdhkar('sabah', 'korunma-duasi', 3, morning).sabah['korunma-duasi']).toBe(2)
    localStorage.quota = Infinity
    expect(countAdhkar('sabah', 'korunma-duasi', 3, morning).sabah['korunma-duasi']).toBe(3)
    expect(getAdhkarCounts(morning).sabah['korunma-duasi']).toBe(3)
  })

  it('tek başına yedek hatırlatması çıkarmaz', () => {
    countAdhkar('sabah', 'korunma-duasi', 3, morning)
    expect(isBackupDue(morning)).toBe(false)
  })
})
