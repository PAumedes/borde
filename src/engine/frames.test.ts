import { describe, expect, it } from "vitest";
import {
  computePaneFrameGeometry,
  FRAME_STYLES,
  resolvePaneCaption,
} from "./frames";
import { computeLayout, createDefaultConfig } from "./layout";
import { createTranslator } from "../i18n/translations";
import type { TranslationKey } from "../i18n/translations";
import type { FrameStyleId, Rect } from "./types";

describe("instant & film photo frame geometry", () => {
  const pane: Rect = { x: 80, y: 100, width: 920, height: 1150 };

  it("returns the exact pane rect with no card chrome for gallery style", () => {
    const geom = computePaneFrameGeometry(pane, "gallery");
    expect(geom.family).toBe("gallery");
    expect(geom.effectiveRotated).toBe(false);
    expect(geom.cardRect).toEqual(pane);
    expect(geom.photoRect).toEqual(pane);
    expect(geom.chinRect).toBeNull();
    expect(geom.hasDropShadow).toBe(false);
    expect(geom.sprockets).toHaveLength(0);
  });

  it("computes authentic Polaroid 600 proportions with a square photo window and wide bottom chin", () => {
    const geom = computePaneFrameGeometry(pane, "polaroid-600");
    expect(geom.family).toBe("paper-card");
    expect(geom.cardRect.x).toBeGreaterThanOrEqual(pane.x);
    expect(geom.cardRect.y).toBeGreaterThanOrEqual(pane.y);
    expect(geom.cardRect.x + geom.cardRect.width).toBeLessThanOrEqual(
      pane.x + pane.width + 0.01
    );
    expect(geom.cardRect.y + geom.cardRect.height).toBeLessThanOrEqual(
      pane.y + pane.height + 0.01
    );

    const photoRatio = geom.photoRect.width / geom.photoRect.height;
    expect(photoRatio).toBeCloseTo(1, 2);

    const topBorder = geom.photoRect.y - geom.cardRect.y;
    const bottomChin =
      geom.cardRect.y +
      geom.cardRect.height -
      (geom.photoRect.y + geom.photoRect.height);
    expect(bottomChin).toBeGreaterThan(topBorder * 3);
    expect(geom.chinRect).not.toBeNull();
    expect(geom.hasDropShadow).toBe(true);
  });

  it("distinguishes portrait Instax Mini, square Instax SQ, and landscape Instax Wide apertures and moves chin right when rotated", () => {
    const mini = computePaneFrameGeometry(pane, "instax-mini");
    const square = computePaneFrameGeometry(pane, "instax-square");
    const wide = computePaneFrameGeometry(pane, "instax-wide");

    expect(mini.photoRect.height).toBeGreaterThan(mini.photoRect.width);
    expect(square.photoRect.width / square.photoRect.height).toBeCloseTo(1, 2);
    expect(wide.photoRect.width).toBeGreaterThan(wide.photoRect.height);

    // Rotated Instax Wide switches from landscape (99x62) to portrait (62x99) and moves chin to the right
    const wideRotated = computePaneFrameGeometry(pane, "instax-wide", true);
    expect(wideRotated.effectiveRotated).toBe(true);
    expect(wideRotated.photoRect.height).toBeGreaterThan(
      wideRotated.photoRect.width
    );
    expect(wideRotated.chinRect).not.toBeNull();
    expect(wideRotated.chinRect!.x).toBeGreaterThanOrEqual(
      wideRotated.photoRect.x + wideRotated.photoRect.width - 0.01
    );
  });

  it("ignores stale rotated=true when switching from a rotated instant card to 35mm or 70mm film", () => {
    for (const style of ["film-35mm", "film-70mm"] as const) {
      const fresh = computePaneFrameGeometry(pane, style, false, 1080);
      const withStaleRotation = computePaneFrameGeometry(pane, style, true, 1080);
      expect(withStaleRotation.effectiveRotated).toBe(false);
      expect(withStaleRotation).toEqual(fresh);
    }
  });

  it("generates full-width 35mm (18 holes) and wider 70mm cinema (28 holes) sprockets inside the rebate", () => {
    const film35 = computePaneFrameGeometry(pane, "film-35mm", false, 1080);
    const film70 = computePaneFrameGeometry(pane, "film-70mm", false, 1080);
    expect(film35.family).toBe("film-strip");
    expect(film70.family).toBe("film-strip");
    expect(film35.cardRect.x).toBe(0);
    expect(film35.cardRect.width).toBe(1080);
    expect(film70.cardRect.width).toBe(1080);
    expect(film35.hasDropShadow).toBe(false);
    expect(film70.hasDropShadow).toBe(false);
    expect(film35.sprockets).toHaveLength(18);
    expect(film70.sprockets).toHaveLength(28);
    expect(film70.photoRect.width / film70.photoRect.height).toBeGreaterThan(
      film35.photoRect.width / film35.photoRect.height
    );
    for (const film of [film35, film70]) {
      for (const hole of film.sprockets) {
        expect(hole.x).toBeGreaterThanOrEqual(film.cardRect.x);
        expect(hole.y).toBeGreaterThanOrEqual(film.cardRect.y);
        expect(hole.x + hole.width).toBeLessThanOrEqual(
          film.cardRect.x + film.cardRect.width + 0.01
        );
        expect(hole.y + hole.height).toBeLessThanOrEqual(
          film.cardRect.y + film.cardRect.height + 0.01
        );
      }
    }
  });

  it("keeps sprockets inside cardRect and outside photoRect (or omits them) on extreme tiny UI triptych panes", () => {
    const config = createDefaultConfig();
    config.aspectRatio = "custom";
    config.customWidth = 200;
    config.customHeight = 200;
    config.template = "triptych-col";
    config.passePartout.marginPercent = 25;
    config.passePartout.gutterPx = 80;
    const layout = computeLayout(config);

    for (const style of ["film-35mm", "film-70mm"] as const) {
      for (const p of layout.panes) {
        const geom = computePaneFrameGeometry(p, style, false);
        for (const hole of geom.sprockets) {
          expect(hole.x).toBeGreaterThanOrEqual(geom.cardRect.x - 0.01);
          expect(hole.y).toBeGreaterThanOrEqual(geom.cardRect.y - 0.01);
          expect(hole.x + hole.width).toBeLessThanOrEqual(
            geom.cardRect.x + geom.cardRect.width + 0.01
          );
          expect(hole.y + hole.height).toBeLessThanOrEqual(
            geom.cardRect.y + geom.cardRect.height + 0.01
          );
          const abovePhoto = hole.y + hole.height <= geom.photoRect.y + 0.01;
          const belowPhoto =
            hole.y >= geom.photoRect.y + geom.photoRect.height - 0.01;
          expect(abovePhoto || belowPhoto).toBe(true);
        }
      }
    }
  });

  it("computes square 50x50mm Ektachrome Diapo slide mount with 3:2 inner transparency aperture", () => {
    const diapo = computePaneFrameGeometry(pane, "diapo-ektachrome");
    expect(diapo.cardRect.width / diapo.cardRect.height).toBeCloseTo(1, 2);
    expect(diapo.photoRect.width / diapo.photoRect.height).toBeCloseTo(1.5, 2);
  });

  it("keeps photoRect strictly inside cardRect across all styles even on tiny panes", () => {
    const tiny: Rect = { x: 10, y: 10, width: 40, height: 40 };
    for (const style of FRAME_STYLES) {
      const geom = computePaneFrameGeometry(tiny, style.id as FrameStyleId);
      expect(geom.photoRect.width).toBeGreaterThanOrEqual(1);
      expect(geom.photoRect.height).toBeGreaterThanOrEqual(1);
      expect(geom.photoRect.x).toBeGreaterThanOrEqual(geom.cardRect.x);
      expect(geom.photoRect.y).toBeGreaterThanOrEqual(geom.cardRect.y);
      expect(geom.photoRect.x + geom.photoRect.width).toBeLessThanOrEqual(
        geom.cardRect.x + geom.cardRect.width + 0.01
      );
      expect(geom.photoRect.y + geom.photoRect.height).toBeLessThanOrEqual(
        geom.cardRect.y + geom.cardRect.height + 0.01
      );
    }
  });

  it("has a complete EN and ES translation for every registered FrameStyleId", () => {
    const tEn = createTranslator("en");
    const tEs = createTranslator("es");
    for (const style of FRAME_STYLES) {
      const key = `frame.style.${style.id}` as TranslationKey;
      const en = tEn(key);
      const es = tEs(key);
      expect(en).toBeTruthy();
      expect(es).toBeTruthy();
      expect(en).not.toBe(key);
      expect(es).not.toBe(key);
    }
  });

  it("resolves per-pane captions with fallback to frame caption and respects empty overrides", () => {
    const basePane = {
      photoId: "p1",
      zoom: 1,
      panX: 0,
      panY: 0,
      fitMode: "cover" as const,
    };

    expect(resolvePaneCaption(basePane, "Buenos Aires")).toBe("Buenos Aires");
    expect(resolvePaneCaption({ ...basePane, caption: "Mendoza" }, "Buenos Aires")).toBe(
      "Mendoza"
    );
    expect(resolvePaneCaption({ ...basePane, caption: "" }, "Buenos Aires")).toBe("");
    expect(resolvePaneCaption(undefined, "Salta")).toBe("Salta");
  });
});
