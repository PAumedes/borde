import { describe, expect, it } from "vitest";
import {
  CANVAS_MAX_NOISE_TILE_DIM,
  computeCanvasGrainParams,
  computePhotoshopGrainParams,
} from "./grain";

describe("grain parameter calculations", () => {
  it("disables grain when amount is 0 or negative", () => {
    for (const amount of [0, -15]) {
      const ps = computePhotoshopGrainParams({
        amount,
        size: 1.5,
        roughness: 50,
        monochrome: true,
        target: "photos",
      });
      expect(ps.enabled).toBe(false);

      const canvas = computeCanvasGrainParams(
        { amount, size: 1.5, roughness: 50, monochrome: true, target: "photos" },
        1080,
        1350,
        1
      );
      expect(canvas.enabled).toBe(false);
    }
  });

  it("scales Photoshop noise, opacity, and blur radius predictably", () => {
    const fine = computePhotoshopGrainParams({
      amount: 30,
      size: 0.6,
      roughness: 20,
      monochrome: true,
      target: "photos",
    });
    const coarse = computePhotoshopGrainParams({
      amount: 80,
      size: 2.5,
      roughness: 90,
      monochrome: false,
      target: "canvas",
    });

    expect(fine.enabled).toBe(true);
    expect(fine.blurRadius).toBe(0);
    expect(coarse.noisePercent).toBeGreaterThan(fine.noisePercent);
    expect(coarse.opacityPercent).toBeGreaterThan(fine.opacityPercent);
    expect(coarse.blurRadius).toBeGreaterThan(0.5);
    expect(coarse.opacityPercent).toBeLessThanOrEqual(100);
    expect(coarse.noisePercent).toBeLessThanOrEqual(100);
  });

  it("computes smaller offscreen grid dimensions for coarser grain size", () => {
    const smallGrain = computeCanvasGrainParams(
      { amount: 50, size: 0.8, roughness: 50, monochrome: true, target: "photos" },
      800,
      1000,
      1
    );
    const largeGrain = computeCanvasGrainParams(
      { amount: 50, size: 2.4, roughness: 50, monochrome: true, target: "photos" },
      800,
      1000,
      1
    );

    expect(largeGrain.noiseWidth).toBeLessThan(smallGrain.noiseWidth);
    expect(largeGrain.noiseHeight).toBeLessThan(smallGrain.noiseHeight);
    expect(largeGrain.noiseWidth).toBeGreaterThanOrEqual(16);
  });

  it("caps noise tile dimensions on huge exports to prevent browser OOM", () => {
    const huge = computeCanvasGrainParams(
      { amount: 60, size: 0.5, roughness: 75, monochrome: false, target: "canvas" },
      12000,
      12000,
      1
    );
    expect(huge.enabled).toBe(true);
    expect(huge.noiseWidth).toBeLessThanOrEqual(CANVAS_MAX_NOISE_TILE_DIM);
    expect(huge.noiseHeight).toBeLessThanOrEqual(CANVAS_MAX_NOISE_TILE_DIM);
  });
});
