import { describe, expect, it } from "vitest";
import { renderLayoutToContext } from "./canvasRenderer";
import { createDefaultConfig } from "./layout";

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

  it("draws carousel slide guides and slide numbers in preview mode, and omits them on export", () => {
    const config = createDefaultConfig();
    config.carouselSlides = 3;

    const preview = createRecordingContext();
    renderLayoutToContext(preview.ctx, config, new Map(), {
      renderScale: 0.25,
      showSelectionOutline: true,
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
      showPlaceholders: false,
    });
    const exportTexts = exported.ops
      .filter((o) => o.op === "fillText")
      .map((o) => String(o.args[0]));
    expect(exportTexts).toEqual([]);
    expect(exported.ops.some((o) => o.op === "setLineDash")).toBe(false);
  });
});
