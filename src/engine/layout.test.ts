import { describe, expect, it } from "vitest";
import {
  buildCarouselSlideFileName,
  computeCarouselSlideRects,
  computeDragPanDelta,
  computeImagePlacement,
  computeLayout,
  createDefaultConfig,
  MAX_CAROUSEL_SLIDES,
  resolveCanvasDimensions,
} from "./layout";

describe("resolveCanvasDimensions", () => {
  it("resolves standard Instagram presets at 1x and 2x", () => {
    const cfg = createDefaultConfig();
    expect(resolveCanvasDimensions({ ...cfg, aspectRatio: "4:5", scale: 1 })).toEqual({
      width: 1080,
      height: 1350,
    });
    expect(resolveCanvasDimensions({ ...cfg, aspectRatio: "9:16", scale: 2 })).toEqual({
      width: 2160,
      height: 3840,
    });
    expect(resolveCanvasDimensions({ ...cfg, aspectRatio: "3:4", scale: 1 })).toEqual({
      width: 1080,
      height: 1440,
    });
  });

  it("resolves custom dimensions safely", () => {
    const cfg = createDefaultConfig();
    expect(
      resolveCanvasDimensions({
        ...cfg,
        aspectRatio: "custom",
        customWidth: 1600,
        customHeight: 1200,
        scale: 1,
      })
    ).toEqual({ width: 1600, height: 1200 });
  });
});

describe("computeLayout", () => {
  it("keeps the diptych split adjustable when a large gutter competes with a small canvas", () => {
    const cfg = createDefaultConfig();
    Object.assign(cfg, {
      aspectRatio: "custom", customWidth: 200, customHeight: 200,
      template: "diptych-col",
    });
    Object.assign(cfg.passePartout, { marginPercent: 25, gutterPx: 80 });

    const wideLeft = computeLayout({ ...cfg, splitRatio: 0.8 });
    const wideRight = computeLayout({ ...cfg, splitRatio: 0.2 });
    const equal = computeLayout({ ...cfg, splitRatio: 0.5 });
    expect(wideLeft.panes[0].width).toBeGreaterThan(equal.panes[0].width);
    expect(equal.panes[0].width).toBeGreaterThan(wideRight.panes[0].width);
    for (const layout of [wideLeft, wideRight, equal]) {
      const [left, right] = layout.panes;
      expect(Math.min(left.width, right.width)).toBeGreaterThanOrEqual(16);
      expect(right.x + right.width).toBe(layout.innerBounds.x + layout.innerBounds.width);
    }
  });
  it("preserves useful pane widths when a large gutter competes with a small canvas", () => {
    const cfg = createDefaultConfig();
    Object.assign(cfg, {
      aspectRatio: "custom", customWidth: 200, customHeight: 200,
      template: "triptych-col",
    });
    Object.assign(cfg.passePartout, { marginPercent: 25, gutterPx: 80 });
    expect(computeLayout(cfg).panes.map((pane) => pane.width)).toEqual([16, 16, 16]);
  });

  it("applies uniform passe-partout and gallery bottom offset", () => {
    const cfg = createDefaultConfig();
    cfg.aspectRatio = "4:5";
    cfg.passePartout.marginPercent = 10;
    cfg.passePartout.galleryOffsetPercent = 5;

    const layout = computeLayout(cfg);
    // short side of 1080x1350 is 1080 -> 10% = 108, +5% = 54
    expect(layout.margins).toEqual({
      top: 108,
      right: 108,
      bottom: 162,
      left: 108,
    });
    expect(layout.innerBounds).toEqual({
      x: 108,
      y: 108,
      width: 864,
      height: 1080,
    });
    expect(layout.panes).toHaveLength(1);
    expect(layout.panes[0]).toEqual(layout.innerBounds);
  });

  it("splits diptych-col with gutter and custom split ratio without pixel drift", () => {
    const cfg = createDefaultConfig();
    cfg.template = "diptych-col";
    cfg.splitRatio = 0.6;
    cfg.passePartout.marginPercent = 0;
    cfg.passePartout.gutterPx = 20;

    const layout = computeLayout(cfg);
    expect(layout.panes).toHaveLength(2);
    const [left, right] = layout.panes;
    expect(left.width + layout.gutterPx + right.width).toBe(1080);
    expect(right.x).toBe(left.x + left.width + layout.gutterPx);
    expect(left.width).toBe(Math.round((1080 - 20) * 0.6));
  });

  it("computes all triptych templates with exact coverage of innerBounds", () => {
    const triptychIds = [
      "triptych-col",
      "triptych-row",
      "triptych-feature-left",
      "triptych-feature-top",
    ] as const;

    for (const template of triptychIds) {
      const cfg = createDefaultConfig();
      cfg.template = template;
      cfg.passePartout.marginPercent = 5;
      cfg.passePartout.gutterPx = 16;

      const layout = computeLayout(cfg);
      expect(layout.panes).toHaveLength(3);
      for (const pane of layout.panes) {
        expect(pane.width).toBeGreaterThan(0);
        expect(pane.height).toBeGreaterThan(0);
        expect(pane.x).toBeGreaterThanOrEqual(layout.innerBounds.x);
        expect(pane.y).toBeGreaterThanOrEqual(layout.innerBounds.y);
        expect(pane.x + pane.width).toBeLessThanOrEqual(
          layout.innerBounds.x + layout.innerBounds.width
        );
        expect(pane.y + pane.height).toBeLessThanOrEqual(
          layout.innerBounds.y + layout.innerBounds.height
        );
      }
    }
  });

  it("keeps all panes strictly inside innerBounds even with extreme margins and oversized gutters", () => {
    const allTemplates = [
      "single",
      "diptych-col",
      "diptych-row",
      "diptych-detail",
      "triptych-col",
      "triptych-row",
      "triptych-feature-left",
      "triptych-feature-top",
      "quad-grid",
    ] as const;

    for (const template of allTemplates) {
      const cfg = createDefaultConfig();
      cfg.aspectRatio = "custom";
      cfg.customWidth = 200;
      cfg.customHeight = 200;
      cfg.template = template;
      cfg.passePartout.marginPercent = 25;
      cfg.passePartout.galleryOffsetPercent = 12;
      cfg.passePartout.gutterPx = 80;

      const layout = computeLayout(cfg);
      for (const pane of layout.panes) {
        expect(pane.width).toBeGreaterThanOrEqual(1);
        expect(pane.height).toBeGreaterThanOrEqual(1);
        expect(pane.x).toBeGreaterThanOrEqual(layout.innerBounds.x);
        expect(pane.y).toBeGreaterThanOrEqual(layout.innerBounds.y);
        expect(pane.x + pane.width).toBeLessThanOrEqual(
          layout.innerBounds.x + layout.innerBounds.width
        );
        expect(pane.y + pane.height).toBeLessThanOrEqual(
          layout.innerBounds.y + layout.innerBounds.height
        );
      }
    }
  });

  it("clamps custom dimensions to valid min/max bounds", () => {
    const tooSmall = createDefaultConfig();
    tooSmall.aspectRatio = "custom";
    tooSmall.customWidth = 10;
    tooSmall.customHeight = 50;
    expect(computeLayout(tooSmall).canvasWidth).toBe(200);
    expect(computeLayout(tooSmall).canvasHeight).toBe(200);

    const tooLarge = createDefaultConfig();
    tooLarge.aspectRatio = "custom";
    tooLarge.customWidth = 20000;
    tooLarge.customHeight = 20000;
    expect(computeLayout(tooLarge).canvasWidth).toBe(6000);
    expect(computeLayout(tooLarge).canvasHeight).toBe(6000);
  });
});

describe("computeImagePlacement", () => {
  it("covers the pane completely with no gaps even at extreme pan", () => {
    const pane = { x: 100, y: 100, width: 400, height: 500 };
    const placement = computeImagePlacement(pane, 3000, 2000, "cover", 1.5, 1, -1);

    expect(placement.drawRect.x).toBeLessThanOrEqual(pane.x);
    expect(placement.drawRect.y).toBeLessThanOrEqual(pane.y);
    expect(placement.drawRect.x + placement.drawRect.width).toBeGreaterThanOrEqual(
      pane.x + pane.width - 0.001
    );
    expect(placement.drawRect.y + placement.drawRect.height).toBeGreaterThanOrEqual(
      pane.y + pane.height - 0.001
    );
  });

  it("fits the full image inside the pane in contain mode at 1x zoom", () => {
    const pane = { x: 0, y: 0, width: 400, height: 400 };
    const placement = computeImagePlacement(pane, 1600, 800, "contain", 1, 0, 0);

    expect(placement.drawRect.width).toBeCloseTo(400);
    expect(placement.drawRect.height).toBeCloseTo(200);
    expect(placement.drawRect.y).toBeCloseTo(100);
  });

  it("computes seamless horizontal Instagram carousel dimensions, slide rects, and clamping (1..10)", () => {
    const single = createDefaultConfig();
    const singleLayout = computeLayout(single);

    const carousel = createDefaultConfig();
    carousel.aspectRatio = "4:5";
    carousel.carouselSlides = 3;
    const layout = computeLayout(carousel);

    expect(layout.slideCount).toBe(3);
    expect(layout.slideWidth).toBe(1080);
    expect(layout.canvasWidth).toBe(3240);
    expect(layout.canvasHeight).toBe(1350);
    expect(layout.margins).toEqual(singleLayout.margins);

    const slides = computeCarouselSlideRects(layout);
    expect(slides).toEqual([
      { x: 0, y: 0, width: 1080, height: 1350 },
      { x: 1080, y: 0, width: 1080, height: 1350 },
      { x: 2160, y: 0, width: 1080, height: 1350 },
    ]);

    carousel.carouselSlides = 25;
    expect(computeLayout(carousel).slideCount).toBe(MAX_CAROUSEL_SLIDES);
    carousel.carouselSlides = 0;
    expect(computeLayout(carousel).slideCount).toBe(1);
  });

  it("formats zero-padded carousel slide filenames cleanly", () => {
    expect(buildCarouselSlideFileName("my shoot", "4:5", 0, 3)).toBe(
      "my-shoot_4x5_slide-01-of-03.jpg"
    );
    expect(buildCarouselSlideFileName("borde", "1:1", 9, 10)).toBe(
      "borde_1x1_slide-10-of-10.jpg"
    );
  });

  it("maps pointer drag canvas pixels 1:1 to image displacement via computeDragPanDelta", () => {
    const pane = { x: 0, y: 0, width: 1000, height: 1000 };
    // 2000x1000 landscape photo in 1000x1000 pane at cover 1x -> drawW=2000, overflowX=500, overflowY=0
    const before = computeImagePlacement(pane, 2000, 1000, "cover", 1, 0, 0);
    const { dPanX, dPanY } = computeDragPanDelta(125, 80, pane, 2000, 1000, "cover", 1);
    expect(dPanX).toBeCloseTo(0.25);
    expect(dPanY).toBe(0);

    const after = computeImagePlacement(pane, 2000, 1000, "cover", 1, dPanX, dPanY);
    expect(after.drawRect.x - before.drawRect.x).toBeCloseTo(125);
  });

  it("computes the 2x2 quad-grid template with exact 4-pane geometry and uniform gutters", () => {
    const cfg = createDefaultConfig();
    cfg.aspectRatio = "1:1";
    cfg.template = "quad-grid";
    cfg.passePartout.marginPercent = 0;
    cfg.passePartout.gutterPx = 20;

    const layout = computeLayout(cfg);
    expect(layout.panes).toHaveLength(4);
    const [tl, tr, bl, br] = layout.panes;
    expect(tl.width + layout.gutterPx + tr.width).toBe(1080);
    expect(bl.width + layout.gutterPx + br.width).toBe(1080);
    expect(tl.height + layout.gutterPx + bl.height).toBe(1080);
    expect(tr.height + layout.gutterPx + br.height).toBe(1080);
    expect(tr.x).toBe(tl.x + tl.width + layout.gutterPx);
    expect(bl.y).toBe(tl.y + tl.height + layout.gutterPx);
    expect(br.x).toBe(tr.x);
    expect(br.y).toBe(bl.y);
  });
});
