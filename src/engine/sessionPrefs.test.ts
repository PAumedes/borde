import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "./layout";
import type { StorageLike } from "./presets";
import {
  loadLastConfig,
  loadSavedLocale,
  saveLastConfig,
  saveSavedLocale,
} from "./sessionPrefs";

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

describe("session preferences persistence", () => {
  it("saves and restores preferred EN/ES locale and ignores invalid values", () => {
    const storage = createMemoryStorage();
    expect(loadSavedLocale(storage)).toBeNull();

    saveSavedLocale("es", storage);
    expect(loadSavedLocale(storage)).toBe("es");

    storage.setItem("borde.locale.v1", "fr");
    expect(loadSavedLocale(storage)).toBeNull();
  });

  it("saves and restores last-used framing, grain, and export settings without stale photo IDs", () => {
    const storage = createMemoryStorage();
    const cfg = createDefaultConfig();
    cfg.aspectRatio = "3:4";
    cfg.template = "diptych-col";
    cfg.backgroundColor = "#181818";
    cfg.frame.style = "polaroid-600";
    cfg.grain.amount = 35;
    cfg.exportConfig.jpegQuality = 88;
    cfg.exportConfig.fileNamePrefix = "editorial";
    cfg.panes[0].photoId = "stale-photo-id";
    cfg.panes[0].zoom = 2.5;

    saveLastConfig(cfg, storage);
    const restored = loadLastConfig(storage);

    expect(restored).not.toBeNull();
    expect(restored!.aspectRatio).toBe("3:4");
    expect(restored!.template).toBe("diptych-col");
    expect(restored!.backgroundColor).toBe("#181818");
    expect(restored!.frame.style).toBe("polaroid-600");
    expect(restored!.grain.amount).toBe(35);
    expect(restored!.exportConfig.jpegQuality).toBe(88);
    expect(restored!.exportConfig.fileNamePrefix).toBe("editorial");
    // Fresh session should not carry stale photo IDs or zoom from an old photo
    expect(restored!.panes[0].photoId).toBeNull();
    expect(restored!.panes[0].zoom).toBe(1);
  });

  it("recovers safely from corrupt or throwing storage", () => {
    const throwing: StorageLike = {
      getItem: () => "{not-json",
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(loadSavedLocale(throwing)).toBeNull();
    expect(loadLastConfig(throwing)).toBeNull();
    expect(() => saveSavedLocale("en", throwing)).not.toThrow();
    expect(() => saveLastConfig(createDefaultConfig(), throwing)).not.toThrow();
    expect(loadLastConfig(null)).toBeNull();
  });
});
