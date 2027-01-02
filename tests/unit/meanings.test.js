import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../../src/data/anlam.json";
import kelime from "../../src/data/kelime.json";
import { checkMeanings, pickOf, summarize, wordPlaces } from "../../scripts/lib/anlam.mjs";

const surahs = new Map();
const mealText = (verse, id) => {
  const [s, a] = verse.split(":").map(Number);
  if (!surahs.has(s)) surahs.set(s, JSON.parse(readFileSync(`public/data/surah-${s}.json`, "utf8")));
  return surahs.get(s).verses.find((v) => v.verse_number === a)?.translations[id];
};
const check = (d) => checkMeanings(d, kelime, mealText);
/** Listenin bozulmuş kopyası. `change`, verilen kimlikteki kaydı değiştirir. */
const broken = (id, change) => {
  const copy = structuredClone(data);
  change(copy.kelimeler.find((r) => r.id === id), copy);
  return check(copy);
};
const DAY = "anlam-8-a";

describe("anlam listesi", () => {
  it("kabul koşullarını sağlar", () => expect(check(data)).toEqual([]));

  it("11 surenin 230 yerini ve 127 maddeyi kapsar", () => {
    expect(wordPlaces(kelime).size).toBe(230);
    const { madde, uygun, kismen, gizli } = summarize(data);
    expect(madde).toBe(127);
    expect(uygun + kismen + gizli).toBe(127);
  });

  it("uygulama paketine girmez", () => {
    const app = import.meta.glob("../../src/**/*.{js,jsx}", { query: "?raw", import: "default", eager: true });
    expect(Object.keys(app).length).toBeGreaterThan(20);
    expect(Object.entries(app).filter(([, code]) => code.includes("anlam.json"))).toEqual([]);
  });
});

describe("denetim bozuk kaydı yakalar", () => {
  it.each([
    ["tek kaynak", (r) => r.kaynak.splice(1), "iki bağımsız kaynak yok"],
    ["aynı kaynak iki kez", (r) => (r.kaynak = [r.kaynak[0], r.kaynak[0]]), "iki bağımsız kaynak yok"],
    ["künyesiz kaynak", (r) => (r.kaynak[0].yer = " "), "künyesi"],
    ["bilinmeyen kaynak", (r) => (r.kaynak[0].k = "site"), "bilinmeyen kaynak"],
    ["boş karşılık", (r) => (r.karsilik = ""), "karşılık boş"],
    ["İngilizce karşılık", (r) => (r.karsilik = "the day"), "Türkçe olmayan"],
    ["kaynakta olmayan karşılık", (r) => (r.karsilik = "gece"), "geçmiyor"],
    ["tek meal", (r) => r.meal.splice(1), "iki meal yok"],
    ["mealde olmayan alıntı", (r) => (r.meal[0].alinti = "gecenin"), "mealinde geçmiyor"],
    ["yan kelimeye kaymış adres", (r) => (r.yer = ["1:4:3"]), "başka maddenin yeri"],
    ["olmayan adres", (r) => (r.yer = ["1:4:9"]), "adres yok"],
    ["nedensiz gizli", (r) => Object.assign(r, { durum: "gizli", karsilik: null }), "nedeni yok"],
    ["karşılığı açık kalan gizli", (r) => Object.assign(r, { durum: "gizli", neden: "x" }), "boş olmalı"],
    ["kelimede olmayan ek", (r) => (r.ekDahil = ["ek-se"]), "bu kelimede yok"],
    ["Arapça yazı", (r) => (r.not = "\u0628"), "Arapça yazı"],
  ])("%s", (_, change, message) => expect(broken(DAY, change).join("\n")).toContain(message));

  it("bağlantısız yer ve eksik madde", () => {
    const errors = broken(DAY, (_, d) => (d.kelimeler = d.kelimeler.filter((r) => r.id !== DAY)));
    expect(errors).toEqual(["bağlantısız yer: 1:4:2", "madde listede yok: 8", expect.stringContaining("köprü 8")]);
  });
});

it("karşılığın alıntıdan nasıl alındığını bulur", () => {
  expect(pickOf("gün", "Gün")).toBe("aynen");
  expect(pickOf("sahip", "Sahip, hükümran")).toBe("seçildi");
  expect(pickOf("âlemler", "Âlemlerin Rabbi")).toBe("kısaltıldı");
  expect(pickOf("gün", "bugün")).toBeNull();
});
