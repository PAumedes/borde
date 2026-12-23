import { describe, expect, it } from "vitest";
import { renderLayoutToContext } from "./canvasRenderer";
import { createDefaultConfig } from "./layout";
import { assertExportDimensions } from "./canvasUtils";

it("rejects overlong but low-area browser exports", () => {
  expect(() => assertExportDimensions(12_000, 400)).toThrow(/browser canvas limit/);
  expect(() => assertExportDimensions(2160, 3840)).not.toThrow();
});

interface RecordedOp {
  op: string;
  args: unknown[];
}

function createRecordingContext() {
  const ops: RecordedOp[] = [];
  let saveDepth = 0;
  let maxDepth = 0;

  const gradientStub = {
    addColorStop: () => {},
  };

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "high",
    save() {
      saveDepth++;
      maxDepth = Math.max(maxDepth, saveDepth);
      ops.push({ op: "save", args: [] });
    },
    restore() {
      saveDepth--;
      ops.push({ op: "restore", args: [] });
    },
    fillRect(...args: unknown[]) {
      ops.push({ op: "fillRect", args });
    },
    strokeRect(...args: unknown[]) {
      ops.push({ op: "strokeRect", args });
    },
    beginPath() {
      ops.push({ op: "beginPath", args: [] });
    },
    closePath() {
      ops.push({ op: "closePath", args: [] });
    },
    rect(...args: unknown[]) {
      ops.push({ op: "rect", args });
    },
    moveTo(...args: unknown[]) {
      ops.push({ op: "moveTo", args });
    },
    lineTo(...args: unknown[]) {
      ops.push({ op: "lineTo", args });
    },
    quadraticCurveTo(...args: unknown[]) {
      ops.push({ op: "quadraticCurveTo", args });
    },
    clip() {
      ops.push({ op: "clip", args: [] });
    },
    fill(...args: unknown[]) {
      ops.push({ op: "fill", args });
    },
    stroke() {
      ops.push({ op: "stroke", args: [] });
    },
    setLineDash(...args: unknown[]) {
      ops.push({ op: "setLineDash", args });
    },
    translate(...args: unknown[]) {
      ops.push({ op: "translate", args });
    },
    rotate(...args: unknown[]) {
      ops.push({ op: "rotate", args });
    },
    scale(...args: unknown[]) {
      ops.push({ op: "scale", args });
    },
    drawImage(...args: unknown[]) {
      ops.push({ op: "drawImage", args });
    },
    fillText(...args: unknown[]) {
      ops.push({ op: "fillText", args });
    },
    measureText(text: string) {
      return { width: text.length * 8 };
    },
    createLinearGradient() {
      return gradientStub;
    },
  } as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    ops,
    getSaveDepth: () => saveDepth,
    getMaxDepth: () => maxDepth,
  };
}

describe("canvasRenderer characterization tests", () => {
  it("balances save/restore across all frame styles and renders background first", () => {
    const styles = [
      "gallery",
      "polaroid-600",
      "instax-mini",
      "instax-square",
      "instax-wide",
      "diapo-ektachrome",
      "film-35mm",
      "film-70mm",
    ] as const;

    for (const style of styles) {
      const rec = createRecordingContext();
      const config = createDefaultConfig();
      config.frame.style = style;
      config.frame.caption = "TEST 2026";
      config.passePartout.keylinePx = 2;

      renderLayoutToContext(rec.ctx, config, new Map(), {
        renderScale: 0.5,
        selectedPaneIndex: 0,
        showSelectionOutline: true,
        showPlaceholders: true,
      });

      expect(rec.getSaveDepth()).toBe(0);
      expect(rec.ops[0]?.op).toBe("save");
      expect(rec.ops[1]?.op).toBe("fillRect");
    }
  });

  it("omits placeholders and selection outlines during export (showPlaceholders=false)", () => {
    const rec = createRecordingContext();
    const config = createDefaultConfig();
    renderLayoutToContext(rec.ctx, config, new Map(), {
      renderScale: 1,
      selectedPaneIndex: 0,
      showSelectionOutline: false,
      showPlaceholders: false,
    });

    const dashCalls = rec.ops.filter((o) => o.op === "setLineDash");
    expect(dashCalls).toHaveLength(0);
    expect(rec.getSaveDepth()).toBe(0);
  });

  it("draws photos in order (backdrop → photo → overlay) when a loaded image is present", () => {
    const rec = createRecordingContext();
    const config = createDefaultConfig();
    config.frame.style = "polaroid-600";
    config.frame.caption = "TOKYO";
    config.panes[0].photoId = "p1";

    const fakeImg = {
      naturalWidth: 1600,
      naturalHeight: 1200,
    } as HTMLImageElement;

    renderLayoutToContext(
      rec.ctx,
      config,
      new Map([["p1", fakeImg]]),
      { renderScale: 0.5, showPlaceholders: false }
    );

    const drawIdx = rec.ops.findIndex(
      (o) => o.op === "drawImage" && o.args[0] === fakeImg
    );
    const captionIdx = rec.ops.findIndex(
      (o) => o.op === "fillText" && o.args[0] === "T"
    );
    expect(drawIdx).toBeGreaterThan(0);
    expect(captionIdx).toBeGreaterThan(drawIdx);
    expect(rec.getSaveDepth()).toBe(0);
  });

  it("keeps outer rect and inner rounded cutout in the same compound path for evenodd corner masks (never paints solid box over photos)", () => {
    const paperStyles = [
      "polaroid-600",
      "instax-mini",
      "instax-square",
      "instax-wide",
      "diapo-ektachrome",
    ] as const;

    const fakeImg = {
      naturalWidth: 1400,
      naturalHeight: 1400,
    } as HTMLImageElement;

    for (const style of paperStyles) {
      const rec = createRecordingContext();
      const config = createDefaultConfig();
      config.template = "triptych-col";
      config.frame.style = style;
      config.panes[0].photoId = "p1";
      config.panes[1].photoId = "p2";
      config.panes[2].photoId = "p3";

      renderLayoutToContext(
        rec.ctx,
        config,
        new Map([
          ["p1", fakeImg],
          ["p2", fakeImg],
          ["p3", fakeImg],
        ]),
        { renderScale: 0.5, showPlaceholders: false }
      );

      // Every evenodd fill must contain BOTH the outer rect AND the inner rounded subpath
      // without a stray beginPath() clearing the outer rect in between.
      const evenOddIndices = rec.ops
        .map((op, i) => (op.op === "fill" && op.args[0] === "evenodd" ? i : -1))
        .filter((i) => i >= 0);

      expect(evenOddIndices.length).toBe(3);

      for (const fillIdx of evenOddIndices) {
        let beginIdx = fillIdx - 1;
        while (beginIdx >= 0 && rec.ops[beginIdx].op !== "beginPath") {
          beginIdx--;
        }
        const pathOps = rec.ops.slice(beginIdx + 1, fillIdx).map((o) => o.op);
        expect(pathOps[0]).toBe("rect");
        expect(pathOps.includes("moveTo") || pathOps.filter((o) => o === "rect").length >= 2).toBe(true);
      }
    }
  });

  it("draws carousel slide guides and slide numbers in preview mode (including single-pane without selection outline), and omits them on export", () => {
    const config = createDefaultConfig();
    config.template = "single";
    config.carouselSlides = 3;

    // Preview on single template has showSelectionOutline: false, showCarouselGuides: true
    const preview = createRecordingContext();
    renderLayoutToContext(preview.ctx, config, new Map(), {
      renderScale: 0.25,
      showSelectionOutline: false,
      showCarouselGuides: true,
      showPlaceholders: false,
    });
    const previewTexts = preview.ops
      .filter((o) => o.op === "fillText")
      .map((o) => String(o.args[0]));
    expect(previewTexts).toEqual(["1", "2", "3"]);
    expect(preview.ops.some((o) => o.op === "setLineDash")).toBe(true);

    const exported = createRecordingContext();
    renderLayoutToContext(exported.ctx, config, new Map(), {
      renderScale: 1,
      showSelectionOutline: false,
      showCarouselGuides: false,
      showPlaceholders: false,
    });
    const exportTexts = exported.ops
      .filter((o) => o.op === "fillText")
      .map((o) => String(o.args[0]));
    expect(exportTexts).toEqual([]);
    expect(exported.ops.some((o) => o.op === "setLineDash")).toBe(false);
  });

  it("renders cleanly across the full configuration matrix (all templates × sourceModes × frameStyles × aspectRatios × carouselSlides)", () => {
    const templates = [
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
    const sourceModes = ["multi", "single"] as const;
    const frameStyles = [
      "gallery",
      "polaroid-600",
      "instax-mini",
      "instax-square",
      "instax-wide",
      "diapo-ektachrome",
      "film-35mm",
      "film-70mm",
    ] as const;
    const aspectRatios = ["4:5", "3:4", "1:1", "1.91:1", "9:16"] as const;
    const slideCounts = [1, 2, 3, 5, 10] as const;

    const fakeImg = {
      naturalWidth: 3000,
      naturalHeight: 2000,
    } as HTMLImageElement;
    const imgs = new Map([
      ["p1", fakeImg],
      ["p2", fakeImg],
      ["p3", fakeImg],
      ["p4", fakeImg],
    ]);

    // Exhaustive check across templates × sourceModes × frameStyles with 3-slide carousel
    for (const template of templates) {
      for (const sourceMode of sourceModes) {
        for (const frameStyle of frameStyles) {
          const cfg = createDefaultConfig();
          cfg.template = template;
          cfg.sourceMode = sourceMode;
          cfg.frame.style = frameStyle;
          cfg.carouselSlides = 3;
          cfg.panes[0].photoId = "p1";
          cfg.panes[1].photoId = "p2";
          cfg.panes[2].photoId = "p3";
          cfg.panes[3].photoId = "p4";

          const rec = createRecordingContext();
          const layout = renderLayoutToContext(rec.ctx, cfg, imgs, {
            renderScale: 0.25,
            showSelectionOutline: template !== "single",
            showCarouselGuides: true,
            showPlaceholders: false,
          });
          expect(rec.getSaveDepth()).toBe(0);
          expect(layout.slideCount).toBe(3);
          expect(layout.canvasWidth).toBe(layout.slideWidth * 3);
          const badgeTexts = rec.ops
            .filter((o) => o.op === "fillText")
            .map((o) => String(o.args[0]));
          expect(badgeTexts.slice(-3)).toEqual(["1", "2", "3"]);
          expect(rec.ops.some((o) => o.op === "setLineDash")).toBe(true);
        }
      }
    }

    // Exhaustive check across aspectRatios × slideCounts (1..10) on single template
    for (const aspectRatio of aspectRatios) {
      for (const slides of slideCounts) {
        const cfg = createDefaultConfig();
        cfg.aspectRatio = aspectRatio;
        cfg.carouselSlides = slides;
        cfg.template = "single";
        cfg.panes[0].photoId = "p1";

        const rec = createRecordingContext();
        const layout = renderLayoutToContext(rec.ctx, cfg, imgs, {
          renderScale: 0.15,
          showSelectionOutline: false,
          showCarouselGuides: slides > 1,
          showPlaceholders: false,
        });
        expect(rec.getSaveDepth()).toBe(0);
        expect(layout.slideCount).toBe(slides);
        const expectedBadges =
          slides > 1
            ? Array.from({ length: slides }, (_, i) => String(i + 1))
            : [];
        const badgeTexts = rec.ops
          .filter((o) => o.op === "fillText")
          .map((o) => String(o.args[0]));
        expect(badgeTexts).toEqual(expectedBadges);
      }
    }
  });
});
