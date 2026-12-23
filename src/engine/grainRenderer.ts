import {
  computeCanvasGrainParams,
  type CanvasGrainParams,
} from "./grain";
import {
  createOffscreenCanvas,
  createSeededRandom,
} from "./canvasUtils";
import type { GrainConfig, Rect } from "./types";

const GRAIN_SEED_INITIAL = 1337;
const OVERLAY_ALPHA_SCALE = 0.62;
const OVERLAY_ALPHA_CAP = 0.75;
const DIRECT_ALPHA_SCALE = 0.28;
const DIRECT_ALPHA_CAP = 0.36;

export interface GrainTileBuffers {
  tileWidth: number;
  tileHeight: number;
  overlayRgba: Uint8ClampedArray;
  directRgba: Uint8ClampedArray;
}

function samplePhotographicNoise(rand: () => number): number {
  return (
    ((rand() + rand() + rand() - 1.5) * 0.8 + (rand() * 2 - 1) * 0.2) * 1.18
  );
}

/**
 * Pure, DOM-free generator for seamless photographic grain RGBA buffers.
 * Deterministic for a given `(params, seed)` pair so it can be unit tested directly.
 */
export function generateGrainTilePixels(
  params: CanvasGrainParams,
  seed = GRAIN_SEED_INITIAL
): GrainTileBuffers {
  const { noiseWidth, noiseHeight, strength, monochrome } = params;
  const byteCount = noiseWidth * noiseHeight * 4;
  const overlayRgba = new Uint8ClampedArray(byteCount);
  const directRgba = new Uint8ClampedArray(byteCount);
  const rand = createSeededRandom(seed);

  for (let i = 0; i < byteCount; i += 4) {
    if (monochrome) {
      const n = samplePhotographicNoise(rand);
      const ov = Math.max(0, Math.min(255, Math.round(128 + n * strength)));
      overlayRgba[i] = ov;
      overlayRgba[i + 1] = ov;
      overlayRgba[i + 2] = ov;
      overlayRgba[i + 3] = 255;

      const dv = n >= 0 ? 235 : 22;
      directRgba[i] = dv;
      directRgba[i + 1] = dv;
      directRgba[i + 2] = dv;
      directRgba[i + 3] = Math.min(
        255,
        Math.round(Math.abs(n) * strength * 1.65)
      );
    } else {
      const nr = samplePhotographicNoise(rand);
      const ng = samplePhotographicNoise(rand);
      const nb = samplePhotographicNoise(rand);
      overlayRgba[i] = Math.max(
        0,
        Math.min(255, Math.round(128 + nr * strength))
      );
      overlayRgba[i + 1] = Math.max(
        0,
        Math.min(255, Math.round(128 + ng * strength))
      );
      overlayRgba[i + 2] = Math.max(
        0,
        Math.min(255, Math.round(128 + nb * strength))
      );
      overlayRgba[i + 3] = 255;

      directRgba[i] = nr >= 0 ? 235 : 22;
      directRgba[i + 1] = ng >= 0 ? 235 : 22;
      directRgba[i + 2] = nb >= 0 ? 235 : 22;
      directRgba[i + 3] = Math.min(
        255,
        Math.round(
          ((Math.abs(nr) + Math.abs(ng) + Math.abs(nb)) / 3) * strength * 1.65
        )
      );
    }
  }

  return {
    tileWidth: noiseWidth,
    tileHeight: noiseHeight,
    overlayRgba,
    directRgba,
  };
}

interface CachedGrainCanvases {
  key: string;
  overlayTile: HTMLCanvasElement;
  directTile: HTMLCanvasElement;
}

let cachedGrain: CachedGrainCanvases | null = null;

function getGrainTileCanvases(
  params: CanvasGrainParams
): { overlayTile: HTMLCanvasElement; directTile: HTMLCanvasElement } | null {
  const key = `${params.noiseWidth}x${params.noiseHeight}:${params.strength.toFixed(2)}:${params.monochrome ? 1 : 0}`;
  if (cachedGrain && cachedGrain.key === key) {
    return {
      overlayTile: cachedGrain.overlayTile,
      directTile: cachedGrain.directTile,
    };
  }

  const overlayTile = createOffscreenCanvas(
    params.noiseWidth,
    params.noiseHeight
  );
  const directTile = createOffscreenCanvas(
    params.noiseWidth,
    params.noiseHeight
  );
  const oCtx = overlayTile?.getContext("2d");
  const dCtx = directTile?.getContext("2d");
  if (!overlayTile || !directTile || !oCtx || !dCtx) return null;

  const { overlayRgba, directRgba } = generateGrainTilePixels(params);
  const oImg = oCtx.createImageData(params.noiseWidth, params.noiseHeight);
  oImg.data.set(overlayRgba);
  oCtx.putImageData(oImg, 0, 0);

  const dImg = dCtx.createImageData(params.noiseWidth, params.noiseHeight);
  dImg.data.set(directRgba);
  dCtx.putImageData(dImg, 0, 0);

  cachedGrain = { key, overlayTile, directTile };
  return { overlayTile, directTile };
}

export function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grain: GrainConfig,
  renderScale: number,
  clipRects: Rect[] | null
): void {
  if (grain.amount <= 0 || clipRects?.length === 0) return;

  const params = computeCanvasGrainParams(grain, width, height, renderScale);
  if (!params.enabled) return;

  const tiles = getGrainTileCanvases(params);
  if (!tiles) return;

  const stepW = Math.max(1, params.noiseWidth * params.grainScale);
  const stepH = Math.max(1, params.noiseHeight * params.grainScale);
  const tileStarts = new Map<number, Set<number>>();
  for (const rect of clipRects ?? [{ x: 0, y: 0, width, height }]) {
    const endRow = Math.ceil(Math.min(height, rect.y + rect.height) / stepH);
    const endCol = Math.ceil(Math.min(width, rect.x + rect.width) / stepW);
    for (let row = Math.floor(Math.max(0, rect.y) / stepH); row < endRow; row++) {
      const cols = tileStarts.get(row) ?? new Set<number>();
      for (let col = Math.floor(Math.max(0, rect.x) / stepW); col < endCol; col++) {
        cols.add(col);
      }
      tileStarts.set(row, cols);
    }
  }
  const paintTiles = (tile: HTMLCanvasElement) => {
    for (const [row, cols] of tileStarts) {
      for (const col of cols) ctx.drawImage(tile, col * stepW, row * stepH, stepW, stepH);
    }
  };

  ctx.save();
  if (clipRects && clipRects.length > 0) {
    ctx.beginPath();
    for (const r of clipRects) {
      ctx.rect(r.x, r.y, r.width, r.height);
    }
    ctx.clip();
  }

  ctx.imageSmoothingEnabled = params.smooth;

  // Pass 1: organic photographic grain in midtones & highlights via overlay
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = Math.min(
    OVERLAY_ALPHA_CAP,
    params.alpha * OVERLAY_ALPHA_SCALE
  );
  paintTiles(tiles.overlayTile);

  // Pass 2: crisp micro-grain pass so deep blacks and paper borders show texture too
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = Math.min(
    DIRECT_ALPHA_CAP,
    params.alpha * DIRECT_ALPHA_SCALE
  );
  paintTiles(tiles.directTile);

  ctx.restore();
}
