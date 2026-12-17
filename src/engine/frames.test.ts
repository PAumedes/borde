import { describe, expect, it } from "vitest";
import { computePaneFrameGeometry, FRAME_STYLES } from "./frames";
import type { FrameStyleId, Rect } from "./types";

describe("instant & film photo frame geometry", () => {
  const pane: Rect = { x: 80, y: 100, width: 920, height: 1150 };

  it("returns the exact pane rect with no card chrome for gallery style", () => {
    const geom = computePaneFrameGeometry(pane, "gallery");
    expect(geom.cardRect).toEqual(pane);
    expect(geom.photoRect).toEqual(pane);
    expect(geom.chinRect).toBeNull();
    expect(geom.hasDropShadow).toBe(false);
    expect(geom.sprockets).toHaveLength(0);
  });

  it("computes authentic Polaroid 600 proportions with a square photo window and wide bottom chin", () => {
    const geom = computePaneFrameGeometry(pane, "polaroid-600");
    // Card fits inside pane
    expect(geom.cardRect.x).toBeGreaterThanOrEqual(pane.x);
    expect(geom.cardRect.y).toBeGreaterThanOrEqual(pane.y);
    expect(geom.cardRect.x + geom.cardRect.width).toBeLessThanOrEqual(
      pane.x + pane.width + 0.01
    );
    expect(geom.cardRect.y + geom.cardRect.height).toBeLessThanOrEqual(
      pane.y + pane.height + 0.01
    );

    // Polaroid 600 aperture is 1:1 square
    const photoRatio = geom.photoRect.width / geom.photoRect.height;
    expect(photoRatio).toBeCloseTo(1, 2);

    // Bottom chin is significantly taller than top border
    const topBorder = geom.photoRect.y - geom.cardRect.y;
    const bottomChin =
      geom.cardRect.y +
      geom.cardRect.height -
      (geom.photoRect.y + geom.photoRect.height);
    expect(bottomChin).toBeGreaterThan(topBorder * 3);
    expect(geom.chinRect).not.toBeNull();
    expect(geom.hasDropShadow).toBe(true);
  });

  it("distinguishes portrait Instax Mini, square Instax SQ, and landscape Instax Wide apertures", () => {
    const mini = computePaneFrameGeometry(pane, "instax-mini");
    const square = computePaneFrameGeometry(pane, "instax-square");
    const wide = computePaneFrameGeometry(pane, "instax-wide");

    expect(mini.photoRect.height).toBeGreaterThan(mini.photoRect.width);
    expect(square.photoRect.width / square.photoRect.height).toBeCloseTo(1, 2);
    expect(wide.photoRect.width).toBeGreaterThan(wide.photoRect.height);

    // Rotated Instax Wide switches from landscape (99x62) to portrait (62x99)
    const wideRotated = computePaneFrameGeometry(pane, "instax-wide", true);
    expect(wideRotated.photoRect.height).toBeGreaterThan(
      wideRotated.photoRect.width
    );
  });

  it("generates full-width 35mm (18 holes) and wider 70mm cinema (28 holes) sprockets inside the rebate", () => {
    const film35 = computePaneFrameGeometry(pane, "film-35mm", false, 1080);
    const film70 = computePaneFrameGeometry(pane, "film-70mm", false, 1080);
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
});
