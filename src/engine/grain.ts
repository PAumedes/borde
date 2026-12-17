import { clamp } from "./layout";
import type { GrainConfig } from "./types";

const PS_NOISE_SCALE = 0.45;
const PS_ROUGHNESS_BASE = 0.6;
const PS_BLUR_SIZE_THRESHOLD = 0.6;
const PS_BLUR_SCALE = 0.65;
const PS_MIN_BLUR_RADIUS = 0.2;
const PS_OPACITY_SCALE = 0.9;

const CANVAS_MIN_NOISE_DIM = 16;
export const CANVAS_MAX_NOISE_TILE_DIM = 512;
const CANVAS_CONTRAST_BASE = 0.55;
const CANVAS_CONTRAST_SPAN = 1.35;
const CANVAS_STRENGTH_MAX = 115;
const CANVAS_ALPHA_BASE = 0.25;
const CANVAS_ALPHA_SPAN = 0.75;

export interface PhotoshopGrainParams {
  enabled: boolean;
  noisePercent: number;
  opacityPercent: number;
  blurRadius: number;
  monochrome: boolean;
  clipToPhotos: boolean;
}

export interface CanvasGrainParams {
  enabled: boolean;
  noiseWidth: number;
  noiseHeight: number;
  grainScale: number;
  strength: number;
  alpha: number;
  smooth: boolean;
  monochrome: boolean;
}

export function computePhotoshopGrainParams(
  grain: GrainConfig
): PhotoshopGrainParams {
  const amount = clamp(grain.amount, 0, 100);
  if (amount <= 0) {
    return {
      enabled: false,
      noisePercent: 0,
      opacityPercent: 0,
      blurRadius: 0,
      monochrome: grain.monochrome,
      clipToPhotos: grain.target === "photos",
    };
  }

  const roughness = clamp(grain.roughness, 0, 100);
  const size = clamp(grain.size, 0.5, 3);

  const noisePercent = clamp(
    amount * PS_NOISE_SCALE * (PS_ROUGHNESS_BASE + roughness / 100),
    1,
    100
  );
  const opacityPercent = clamp(Math.round(amount * PS_OPACITY_SCALE), 1, 100);
  const rawBlur = Math.max(0, (size - PS_BLUR_SIZE_THRESHOLD) * PS_BLUR_SCALE);
  const blurRadius = rawBlur >= PS_MIN_BLUR_RADIUS ? rawBlur : 0;

  return {
    enabled: true,
    noisePercent,
    opacityPercent,
    blurRadius,
    monochrome: grain.monochrome,
    clipToPhotos: grain.target === "photos",
  };
}

export function computeCanvasGrainParams(
  grain: GrainConfig,
  canvasWidth: number,
  canvasHeight: number,
  renderScale: number
): CanvasGrainParams {
  const amount = clamp(grain.amount, 0, 100);
  if (amount <= 0) {
    return {
      enabled: false,
      noiseWidth: 0,
      noiseHeight: 0,
      grainScale: 1,
      strength: 0,
      alpha: 0,
      smooth: false,
      monochrome: grain.monochrome,
    };
  }

  const size = clamp(grain.size, 0.5, 3);
  const roughness = clamp(grain.roughness, 0, 100);

  // Never downscale the noise tile (< 1.0) — downscaling with smoothing blurs out grain
  const grainScale = Math.max(1, size * Math.max(0.85, renderScale));
  const noiseWidth = clamp(
    Math.round(canvasWidth / grainScale),
    CANVAS_MIN_NOISE_DIM,
    CANVAS_MAX_NOISE_TILE_DIM
  );
  const noiseHeight = clamp(
    Math.round(canvasHeight / grainScale),
    CANVAS_MIN_NOISE_DIM,
    CANVAS_MAX_NOISE_TILE_DIM
  );

  const contrast =
    CANVAS_CONTRAST_BASE + (roughness / 100) * CANVAS_CONTRAST_SPAN;
  const strength = (amount / 100) * CANVAS_STRENGTH_MAX * contrast;
  const alpha = clamp(
    CANVAS_ALPHA_BASE + (amount / 100) * CANVAS_ALPHA_SPAN,
    0,
    1
  );

  return {
    enabled: true,
    noiseWidth,
    noiseHeight,
    grainScale,
    strength,
    alpha,
    smooth: size >= 1.6,
    monochrome: grain.monochrome,
  };
}
