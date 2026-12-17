import { describe, expect, it } from "vitest";
import { createTranslator, translations } from "./translations";

describe("EN/ES i18n translations", () => {
  it("has 100% key parity between English and Spanish dictionaries", () => {
    const enKeys = Object.keys(translations.en).sort();
    const esKeys = Object.keys(translations.es).sort();
    expect(esKeys).toEqual(enKeys);
  });

  it("has no empty translation strings in either locale", () => {
    for (const locale of ["en", "es"] as const) {
      for (const [key, value] of Object.entries(translations[locale])) {
        expect(value.trim().length, `${locale}.${key} should not be empty`).toBeGreaterThan(0);
      }
    }
  });

  it("interpolates template parameters cleanly in both languages", () => {
    const tEn = createTranslator("en");
    const tEs = createTranslator("es");

    expect(tEn("pane.label", { n: 2 })).toBe("Pane 2");
    expect(tEs("pane.label", { n: 2 })).toBe("Panel 2");
    expect(tEn("status.loadedPhotos", { count: 3 })).toContain("3");
    expect(tEs("status.loadedPhotos", { count: 3 })).toContain("3");
  });
});
