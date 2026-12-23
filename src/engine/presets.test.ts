import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "./layout";
import {
  applyPresetPreservingPhotos,
  BUILT_IN_PRESETS,
  computePresetPreviewGeometry,
  createCustomPreset,
  deleteCustomPreset,
  findMatchingPresetId,
  loadCustomPresets,
  saveCustomPresets,
  type StorageLike,
} from "./presets";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe("curated and custom presets engine", () => {
  it("applies a built-in preset while preserving all assigned photoIds and export settings", () => {
    const current = createDefaultConfig();
    current.panes[0].photoId = "photo-a";
    current.panes[1].photoId = "photo-b";
    current.panes[2].photoId = "photo-c";
    current.exportConfig.fileNamePrefix = "my-shoot";

    const polaroidStory = BUILT_IN_PRESETS.find((p) => p.id === "polaroid-story")!;
    expect(polaroidStory).toBeDefined();

    const next = applyPresetPreservingPhotos(current, polaroidStory);
    expect(next.aspectRatio).toBe("9:16");
    expect(next.frame.style).toBe("polaroid-600");
    expect(next.panes.map((p) => p.photoId)).toEqual([
      "photo-a",
      "photo-b",
      "photo-c",
      null,
    ]);
    expect(next.exportConfig.fileNamePrefix).toBe("my-shoot");
  });

  it("creates, persists, reloads, and deletes custom presets safely", () => {
    const storage = createMemoryStorage();
    const cfg = createDefaultConfig();
    cfg.aspectRatio = "1:1";
    cfg.template = "triptych-col";
    cfg.backgroundColor = "#111111";
    cfg.grain.amount = 42;

    const custom = createCustomPreset("  Noir Triptych  ", cfg, "custom-1");
    expect(custom.name).toBe("Noir Triptych");
    expect(custom.builtIn).toBe(false);

    saveCustomPresets([custom], storage);
    const reloaded = loadCustomPresets(storage);
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].name).toBe("Noir Triptych");
    expect(reloaded[0].settings.template).toBe("triptych-col");
    expect(reloaded[0].settings.grain.amount).toBe(42);

    const afterDelete = deleteCustomPreset(reloaded, "custom-1");
    expect(afterDelete).toHaveLength(0);
  });

  it("recovers gracefully from corrupted or restricted storage", () => {
    const corruptStorage: StorageLike = {
      getItem: () => "{not-valid-json",
      setItem: () => {
        throw new Error("Quota exceeded");
      },
    };
    expect(loadCustomPresets(corruptStorage)).toEqual([]);
    expect(() => saveCustomPresets([], corruptStorage)).not.toThrow();
    expect(loadCustomPresets(null)).toEqual([]);
  });

  it("detects when current config matches an active preset and clears once modified", () => {
    const base = createDefaultConfig();
    const portra = BUILT_IN_PRESETS.find((p) => p.id === "portra-35mm")!;
    const applied = applyPresetPreservingPhotos(base, portra);

    expect(findMatchingPresetId(applied, BUILT_IN_PRESETS)).toBe("portra-35mm");

    const tweaked = {
      ...applied,
      grain: { ...applied.grain, amount: 88 },
    };
    expect(findMatchingPresetId(tweaked, BUILT_IN_PRESETS)).toBeNull();
  });

  it("computes normalized mini-preview geometry for every built-in preset", () => {
    for (const preset of BUILT_IN_PRESETS) {
      const preview = computePresetPreviewGeometry(preset);
      expect(preview.canvasWidth).toBeGreaterThan(0);
      expect(preview.canvasHeight).toBeGreaterThan(0);
      expect(preview.panes.length).toBeGreaterThanOrEqual(1);
      for (const pane of preview.panes) {
        expect(pane.photoRect.width).toBeGreaterThan(0);
        expect(pane.photoRect.height).toBeGreaterThan(0);
        expect(pane.cardRect.width).toBeGreaterThanOrEqual(pane.photoRect.width);
      }
    }

    const dupla = BUILT_IN_PRESETS.find((p) => p.id === "minimal-dupla")!;
    expect(computePresetPreviewGeometry(dupla).panes).toHaveLength(2);

    const portra = BUILT_IN_PRESETS.find((p) => p.id === "portra-35mm")!;
    expect(computePresetPreviewGeometry(portra).family).toBe("film-strip");
  });
});
