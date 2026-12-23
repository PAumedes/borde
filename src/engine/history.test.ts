import { describe, expect, it } from "vitest";
import {
  canRedo,
  canUndo,
  createHistory,
  isDefaultConfig,
  pushHistory,
  redoHistory,
  removePhotoFromHistory,
  restoreConfigPreservingPhotos,
  undoHistory,
} from "./history";
import { createDefaultConfig } from "./layout";

describe("history", () => {
  it("starts with empty past and future", () => {
    const h = createHistory(1);
    expect(h.present).toBe(1);
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
  });

  it("pushes, undoes, and redoes state transitions", () => {
    let h = createHistory(1);
    h = pushHistory(h, 2, { now: 1000 });
    h = pushHistory(h, 3, { now: 2000 });
    expect(h.present).toBe(3);
    expect(canUndo(h)).toBe(true);
    expect(canRedo(h)).toBe(false);

    h = undoHistory(h);
    expect(h.present).toBe(2);
    expect(canRedo(h)).toBe(true);

    h = undoHistory(h);
    expect(h.present).toBe(1);
    expect(canUndo(h)).toBe(false);

    h = redoHistory(h);
    expect(h.present).toBe(2);

    // New change clears redo stack
    h = pushHistory(h, 99, { now: 3000 });
    expect(h.present).toBe(99);
    expect(canRedo(h)).toBe(false);
  });

  it("coalesces rapid updates within the same gesture window into one undo step", () => {
    let h = createHistory(0);
    h = pushHistory(h, 10, { now: 1000, coalesceKey: "grain.amount" });
    h = pushHistory(h, 20, { now: 1150, coalesceKey: "grain.amount" });
    h = pushHistory(h, 30, { now: 1300, coalesceKey: "grain.amount" });
    expect(h.present).toBe(30);
    expect(h.past).toEqual([0]);

    // Different key starts a new undo step immediately
    h = pushHistory(h, 40, { now: 1350, coalesceKey: "grain.size" });
    expect(h.past).toEqual([0, 30]);
  });

  it("does not restore a removed browser upload when undoing or redoing edits", () => {
    const config = createDefaultConfig();
    config.panes[0].photoId = "upload-1";
    config.panes[1].photoId = "upload-2";
    const edited = pushHistory(createHistory(config), { ...config, splitRatio: 0.7 });
    const withFuture = undoHistory(edited);
    const cleaned = removePhotoFromHistory(edited, "upload-1");
    const undone = undoHistory(cleaned);
    const redone = redoHistory(removePhotoFromHistory(withFuture, "upload-1"));

    expect(redone.present.splitRatio).toBe(0.7);
    for (const snapshot of [cleaned.present, undone.present, redone.present]) {
      expect(snapshot.panes.slice(0, 2).map((pane) => pane.photoId)).toEqual([null, "upload-2"]);
    }
  });

  it("caps past history length to maxSteps", () => {
    let h = createHistory(0);
    for (let i = 1; i <= 60; i++) {
      h = pushHistory(h, i, { now: i * 1000, maxSteps: 20 });
    }
    expect(h.past.length).toBe(20);
    expect(h.past[0]).toBe(40);
    expect(h.present).toBe(60);
  });

  it("restores default LayoutConfig while preserving assigned photoIds", () => {
    const custom = createDefaultConfig();
    custom.template = "triptych-col";
    custom.backgroundColor = "#000000";
    custom.frame.style = "polaroid-600";
    custom.grain.amount = 65;
    custom.panes[0] = {
      photoId: "photo-a",
      fitMode: "contain",
      zoom: 2.2,
      panX: 0.4,
      panY: -0.3,
    };
    custom.panes[1] = {
      photoId: "photo-b",
      fitMode: "cover",
      zoom: 1.5,
      panX: 0,
      panY: 0,
    };

    const restored = restoreConfigPreservingPhotos(custom);
    expect(restored.template).toBe("single");
    expect(restored.backgroundColor).toBe("#FFFFFF");
    expect(restored.frame.style).toBe("gallery");
    expect(restored.grain.amount).toBe(0);
    expect(restored.panes[0].photoId).toBe("photo-a");
    expect(restored.panes[0].zoom).toBe(1);
    expect(restored.panes[0].panX).toBe(0);
    expect(restored.panes[0].fitMode).toBe("cover");
    expect(restored.panes[1].photoId).toBe("photo-b");
  });

  it("detects whether a config matches defaults regardless of assigned photos or history", () => {
    const cfg = createDefaultConfig();
    cfg.panes[0].photoId = "photo-a";
    cfg.panes[1].photoId = "photo-b";
    expect(isDefaultConfig(cfg)).toBe(true);

    // Changing a setting marks it non-default
    const changed = { ...cfg, grain: { ...cfg.grain, amount: 40 } };
    expect(isDefaultConfig(changed)).toBe(false);

    // Changing it back to default (even without Restore) returns true
    const backToDefault = { ...changed, grain: { ...changed.grain, amount: 0 } };
    expect(isDefaultConfig(backToDefault)).toBe(true);

    // Changing pane zoom/pan/fitMode marks it non-default
    const zoomed = {
      ...cfg,
      panes: cfg.panes.map((p, i) => (i === 0 ? { ...p, zoom: 1.5 } : p)),
    };
    expect(isDefaultConfig(zoomed)).toBe(false);
  });
});
