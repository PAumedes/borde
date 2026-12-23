import type { Rect } from "./types";

export const MAX_EXPORT_PIXELS = 64_000_000;
export const MAX_EXPORT_EDGE = 8192;

export function scaleRect(rect: Rect, scale: number): Rect {
  return {
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  };
}

/**
 * Appends a rounded-rectangle subpath to the current canvas path without
 * resetting it (safe for compound paths such as evenodd cutouts).
 */
export function appendRoundedRectSubpath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  if (radius <= 0.5) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Starts a new canvas path containing a single rounded rectangle.
 */
export function appendRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  appendRoundedRectSubpath(ctx, x, y, w, h, r);
}

export function paintTiledSurface(
  ctx: CanvasRenderingContext2D,
  tile: CanvasImageSource,
  area: Rect,
  tileWidth: number,
  tileHeight: number
): void {
  if (tileWidth <= 0 || tileHeight <= 0) return;
  const endX = area.x + area.width;
  const endY = area.y + area.height;
  for (let y = area.y; y < endY; y += tileHeight) {
    for (let x = area.x; x < endX; x += tileWidth) {
      ctx.drawImage(tile, x, y, tileWidth, tileHeight);
    }
  }
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createOffscreenCanvas(
  width: number,
  height: number
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/**
 * Samples a muted, gallery-friendly average color from an image for "Match Photo".
 */
export function sampleMutedColorFromImage(img: HTMLImageElement): string {
  const sample = createOffscreenCanvas(16, 16);
  const ctx = sample?.getContext("2d");
  if (!sample || !ctx) return "#F5F5F5";
  ctx.drawImage(img, 0, 0, 16, 16);
  const data = ctx.getImageData(0, 0, 16, 16).data;
  let r = 0;
  let g = 0;
  let b = 0;
  const count = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const toHex = (n: number) =>
    Math.round(n / count)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function canExportCanvas(width: number, height: number): boolean {
  return width > 0 && height > 0 &&
    Math.max(width, height) <= MAX_EXPORT_EDGE &&
    width * height <= MAX_EXPORT_PIXELS;
}

export function assertExportDimensions(width: number, height: number): void {
  if (!canExportCanvas(width, height)) {
    throw new Error(
      `Export dimensions ${width}×${height} exceed browser canvas limit (${MAX_EXPORT_EDGE} px per side, ${MAX_EXPORT_PIXELS / 1_000_000} MP).`
    );
  }
}

export function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  const q = Math.max(0.5, Math.min(1, quality / 100));
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to encode JPEG blob."));
        },
        "image/jpeg",
        q
      );
      return;
    }
    try {
      const dataUrl = canvas.toDataURL("image/jpeg", q);
      const base64 = dataUrl.split(",")[1] ?? "";
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      resolve(new Blob([bytes], { type: "image/jpeg" }));
    } catch (err) {
      reject(err);
    }
  });
}
