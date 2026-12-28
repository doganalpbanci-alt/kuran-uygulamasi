import { beforeEach, vi } from 'vitest'

/** Tarayıcı localStorage'ının testte kullanılan kısmı; kota sınırı verilebilir. */
export class MemoryStorage {
  #map = new Map()
  quota = Infinity

  get length() {
    return this.#map.size
  }
  key(i) {
    return [...this.#map.keys()][i] ?? null
  }
  getItem(key) {
    return this.#map.get(String(key)) ?? null
  }
  setItem(key, value) {
    const next = new Map(this.#map).set(String(key), String(value))
    const size = [...next].reduce((n, [k, v]) => n + k.length + v.length, 0)
    if (size > this.quota) throw new DOMException('dolu', 'QuotaExceededError')
    this.#map = next
  }
  removeItem(key) {
    this.#map.delete(String(key))
  }
  /** Bütün içerik, sıradan bağımsız karşılaştırma için. */
  dump() {
    return Object.fromEntries(this.#map)
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage())
})
