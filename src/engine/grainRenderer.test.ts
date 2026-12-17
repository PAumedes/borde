import { describe, expect, it } from "vitest";
import { computeCanvasGrainParams } from "./grain";
import { generateGrainTilePixels } from "./grainRenderer";

describe("pure grain tile pixel generator", () => {
  it("produces deterministic identical RGBA buffers for the same seed and params", () => {
    const params = computeCanvasGrainParams(
      { amount: 60, size: 1.5, roughness: 50, monochrome: true, target: "photos" },
      128,
      128,
      0.5
    );
    const first = generateGrainTilePixels(params, 1337);
    const second = generateGrainTilePixels(params, 1337);
    expect(first.overlayRgba).toEqual(second.overlayRgba);
    expect(first.directRgba).toEqual(second.directRgba);
  });

  it("sets R === G === B on monochrome tiles and independent channels on color tiles", () => {
    const monoParams = computeCanvasGrainParams(
      { amount: 80, size: 1.2, roughness: 70, monochrome: true, target: "canvas" },
      128,
      128,
      1
    );
    const mono = generateGrainTilePixels(monoParams, 42);
    for (let i = 0; i < mono.overlayRgba.length; i += 4) {
      expect(mono.overlayRgba[i]).toBe(mono.overlayRgba[i + 1]);
      expect(mono.overlayRgba[i + 1]).toBe(mono.overlayRgba[i + 2]);
      expect(mono.overlayRgba[i + 3]).toBe(255);
    }

    const colorParams = computeCanvasGrainParams(
      { amount: 80, size: 1.2, roughness: 70, monochrome: false, target: "canvas" },
      128,
      128,
      1
    );
    const color = generateGrainTilePixels(colorParams, 42);
    let colorDiffs = 0;
    for (let i = 0; i < color.overlayRgba.length; i += 4) {
      if (
        color.overlayRgba[i] !== color.overlayRgba[i + 1] ||
        color.overlayRgba[i + 1] !== color.overlayRgba[i + 2]
      ) {
        colorDiffs++;
      }
    }
    expect(colorDiffs).toBeGreaterThan(color.tileWidth * color.tileHeight * 0.5);
  });
});
