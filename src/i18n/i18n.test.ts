import { describe, expect, it } from "vitest";
import { ASPECT_RATIO_PRESETS, BACKGROUND_SWATCHES } from "../engine/layout";
import {
  createTranslator,
  formatStatusMessage,
  translations,
  type StatusMessage,
} from "./translations";

describe("EN/ES i18n translations", () => {
  it("translates tooltips for every aspect ratio and color swatch", () => {
    const keys = [
      ...ASPECT_RATIO_PRESETS.map(({ id }) => `layout.aspect.${id}`),
      ...BACKGROUND_SWATCHES.map(({ hex }) => `frame.swatch.${hex}`),
    ];
    for (const key of keys) {
      expect(translations.en).toHaveProperty([key]);
      expect(translations.es).toHaveProperty([key]);
      expect(Reflect.get(translations.es, key)).not.toBe(Reflect.get(translations.en, key));
    }
  });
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

  it("preserves matching placeholder tokens across English and Spanish", () => {
    const extractTokens = (str: string) =>
      [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();

    for (const key of Object.keys(translations.en) as Array<
      keyof typeof translations.en
    >) {
      expect(
        extractTokens(translations.es[key]),
        `Placeholder mismatch for key "${key}"`
      ).toEqual(extractTokens(translations.en[key]));
    }
  });

  it("interpolates template parameters cleanly and treats $& literally", () => {
    const tEn = createTranslator("en");
    const tEs = createTranslator("es");

    expect(tEn("pane.label", { n: 2 })).toBe("Pane 2");
    expect(tEs("pane.label", { n: 2 })).toBe("Panel 2");
    expect(tEn("status.loadedPhotos", { count: 3 })).toBe("Loaded 3 photo(s).");
    expect(tEs("status.loadedPhotos", { count: 3 })).toBe(
      "Se cargaron 3 foto(s)."
    );
    expect(tEn("status.exportFailed", { message: "Price: $&" })).toBe(
      "Export failed: Price: $&"
    );
  });

  it("retranslates structured StatusMessage entries dynamically across locales", () => {
    const status: StatusMessage = {
      key: "status.psExportedSrgbJpeg",
      params: { width: 1080, height: 1350 },
    };
    expect(formatStatusMessage(null, createTranslator("en"))).toBe("");
    expect(formatStatusMessage(status, createTranslator("en"))).toContain(
      "1080×1350"
    );
    expect(formatStatusMessage(status, createTranslator("en"))).not.toBe(
      formatStatusMessage(status, createTranslator("es"))
    );
    expect(formatStatusMessage(status, createTranslator("es"))).toContain(
      "1080×1350"
    );
  });
});
