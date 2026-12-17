import { normalizeHexColor } from "./color";
import { computePaneFrameGeometry, type PaneFrameGeometry } from "./frames";
import { computeCanvasGrainParams } from "./grain";
import { computeImagePlacement, computeLayout } from "./layout";
import type { GrainConfig, LayoutConfig, Rect } from "./types";

export interface RenderOptions {
  selectedPaneIndex?: number | null;
  showSelectionOutline?: boolean;
  /** Omit numbered placeholders (used for exports) */
  hidePlaceholders?: boolean;
  /** Maximum longest side in px for fast preview rendering; omit for full export resolution */
  maxDimension?: number;
}

const GRAIN_SEED = 1337;
const SELECTION_OUTLINE_COLOR = "#2680eb";
const PLACEHOLDER_BG = "#2b2b2b";
const PLACEHOLDER_TEXT = "#7a7a7a";
const MAX_BROWSER_EXPORT_PIXELS = 64_000_000;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function intersectRects(a: Rect, b: Rect): Rect | null {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x1 || y2 <= y1) return null;
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

function scaleRect(r: Rect, scale: number): Rect {
  return {
    x: r.x * scale,
    y: r.y * scale,
    width: r.width * scale,
    height: r.height * scale,
  };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  radius: number
) {
  const rad = Math.min(radius, r.width / 2, r.height / 2);
  ctx.beginPath();
  if (rad <= 0.5) {
    ctx.rect(r.x, r.y, r.width, r.height);
    return;
  }
  ctx.moveTo(r.x + rad, r.y);
  ctx.lineTo(r.x + r.width - rad, r.y);
  ctx.quadraticCurveTo(r.x + r.width, r.y, r.x + r.width, r.y + rad);
  ctx.lineTo(r.x + r.width, r.y + r.height - rad);
  ctx.quadraticCurveTo(
    r.x + r.width,
    r.y + r.height,
    r.x + r.width - rad,
    r.y + r.height
  );
  ctx.lineTo(r.x + rad, r.y + r.height);
  ctx.quadraticCurveTo(r.x, r.y + r.height, r.x, r.y + r.height - rad);
  ctx.lineTo(r.x, r.y + rad);
  ctx.quadraticCurveTo(r.x, r.y, r.x + rad, r.y);
  ctx.closePath();
}

function drawInstantFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  showShadow: boolean,
  renderScale: number
) {
  if (geom.styleId === "gallery") return;
  const card = scaleRect(geom.cardRect, renderScale);
  const radius = geom.cornerRadiusPx * renderScale;

  if (typeof ctx.save === "function") ctx.save();
  if (showShadow && geom.hasDropShadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.22)";
    ctx.shadowBlur = Math.max(6, 26 * renderScale);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, 10 * renderScale);
  }

  traceRoundedRect(ctx, card, radius);
  ctx.fillStyle = geom.paperColor;
  ctx.fill();

  // Crisp subtle paper edge hairline so white instant cards remain distinct on white canvases
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle =
    geom.styleId === "film-35mm"
      ? "rgba(255, 255, 255, 0.08)"
      : "rgba(0, 0, 0, 0.07)";
  ctx.lineWidth = Math.max(1, renderScale);
  ctx.stroke();

  // 35mm film sprocket holes
  if (geom.sprockets.length > 0) {
    ctx.fillStyle = "#2b2b2b";
    for (const hole of geom.sprockets) {
      const sh = scaleRect(hole, renderScale);
      traceRoundedRect(ctx, sh, Math.max(1, 2.5 * renderScale));
      ctx.fill();
    }
  }
  if (typeof ctx.restore === "function") ctx.restore();
}

function drawInstantFrameOverlay(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  caption: string,
  renderScale: number
) {
  if (geom.styleId === "gallery") return;
  const photo = scaleRect(geom.photoRect, renderScale);

  if (typeof ctx.save === "function") ctx.save();
  if (geom.hasInnerShadow) {
    ctx.strokeStyle = "rgba(0, 0, 0, 0.14)";
    ctx.lineWidth = Math.max(1, 1.5 * renderScale);
    ctx.strokeRect(
      photo.x + 0.5,
      photo.y + 0.5,
      Math.max(1, photo.width - 1),
      Math.max(1, photo.height - 1)
    );
  }

  const trimmed = caption.trim();
  if (trimmed && geom.chinRect && typeof ctx.fillText === "function") {
    const chin = scaleRect(geom.chinRect, renderScale);
    const fontSize = Math.max(9, Math.round(chin.height * 0.24));
    ctx.fillStyle = geom.captionColor;
    ctx.font = `500 ${fontSize}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      trimmed,
      chin.x + chin.width / 2,
      chin.y + chin.height * 0.52,
      chin.width * 0.92
    );
  }
  if (typeof ctx.restore === "function") ctx.restore();
}

function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grain: GrainConfig,
  clipRects: Rect[] | null,
  renderScale: number
) {
  if (clipRects && clipRects.length === 0) return;

  const params = computeCanvasGrainParams(grain, width, height, renderScale);
  if (!params.enabled) return;

  const offscreen = document.createElement("canvas");
  offscreen.width = params.noiseWidth;
  offscreen.height = params.noiseHeight;
  const octx = offscreen.getContext("2d");
  if (!octx) return;

  const imgData = octx.createImageData(params.noiseWidth, params.noiseHeight);
  const data = imgData.data;
  const rand = mulberry32(GRAIN_SEED);

  for (let i = 0; i < data.length; i += 4) {
    const g1 = (rand() + rand() + rand() - 1.5) * 1.15;
    if (params.monochrome) {
      const v = clampByte(128 + g1 * params.strength);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    } else {
      const g2 = (rand() + rand() + rand() - 1.5) * 1.15;
      const g3 = (rand() + rand() + rand() - 1.5) * 1.15;
      data[i] = clampByte(128 + g1 * params.strength);
      data[i + 1] = clampByte(128 + g2 * params.strength);
      data[i + 2] = clampByte(128 + g3 * params.strength);
    }
    data[i + 3] = 255;
  }

  octx.putImageData(imgData, 0, 0);

  if (typeof ctx.save === "function") ctx.save();
  if (clipRects && clipRects.length > 0 && typeof ctx.clip === "function") {
    ctx.beginPath();
    for (const r of clipRects) {
      ctx.rect(r.x, r.y, r.width, r.height);
    }
    ctx.clip();
  }
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = params.alpha;
  ctx.imageSmoothingEnabled = params.smooth;

  // Tile bounded noise canvas across output to keep memory <= 1 MB at any export size
  const tileW = Math.max(1, Math.round(params.noiseWidth * params.grainScale));
  const tileH = Math.max(1, Math.round(params.noiseHeight * params.grainScale));
  for (let ty = 0; ty < height; ty += tileH) {
    for (let tx = 0; tx < width; tx += tileW) {
      ctx.drawImage(offscreen, tx, ty, tileW, tileH);
    }
  }
  if (typeof ctx.restore === "function") ctx.restore();
}

function drawPaneContent(
  ctx: CanvasRenderingContext2D,
  photoRect: Rect,
  scaledPhotoRect: Rect,
  img: HTMLImageElement | undefined,
  paneIndex: number,
  config: LayoutConfig,
  renderScale: number,
  hidePlaceholders: boolean
): Rect | null {
  const paneState = config.panes[paneIndex] ?? config.panes[0];

  if (typeof ctx.save === "function") ctx.save();
  if (typeof ctx.clip === "function") {
    ctx.beginPath();
    ctx.rect(
      scaledPhotoRect.x,
      scaledPhotoRect.y,
      scaledPhotoRect.width,
      scaledPhotoRect.height
    );
    ctx.clip();
  }

  let drawnPhotoRect: Rect | null = null;

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const placement = computeImagePlacement(
      photoRect,
      img.naturalWidth,
      img.naturalHeight,
      paneState.fitMode,
      paneState.zoom,
      paneState.panX,
      paneState.panY
    );
    const scaledDraw: Rect = {
      x: placement.drawRect.x * renderScale,
      y: placement.drawRect.y * renderScale,
      width: placement.drawRect.width * renderScale,
      height: placement.drawRect.height * renderScale,
    };
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      scaledDraw.x,
      scaledDraw.y,
      scaledDraw.width,
      scaledDraw.height
    );
    drawnPhotoRect = intersectRects(scaledPhotoRect, scaledDraw);
  } else if (!hidePlaceholders) {
    ctx.fillStyle = PLACEHOLDER_BG;
    ctx.fillRect(
      scaledPhotoRect.x,
      scaledPhotoRect.y,
      scaledPhotoRect.width,
      scaledPhotoRect.height
    );
    if (typeof ctx.fillText === "function") {
      ctx.fillStyle = PLACEHOLDER_TEXT;
      ctx.font = `${Math.max(12, Math.round(18 * renderScale))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${paneIndex + 1}`,
        scaledPhotoRect.x + scaledPhotoRect.width / 2,
        scaledPhotoRect.y + scaledPhotoRect.height / 2
      );
    }
  }
  if (typeof ctx.restore === "function") ctx.restore();
  return drawnPhotoRect;
}

export function renderLayoutToCanvas(
  canvas: HTMLCanvasElement,
  config: LayoutConfig,
  loadedImages: Map<string, HTMLImageElement>,
  options: RenderOptions = {}
): { renderScale: number } {
  const layout = computeLayout(config);
  const longest = Math.max(layout.canvasWidth, layout.canvasHeight);
  const renderScale =
    options.maxDimension && longest > options.maxDimension
      ? options.maxDimension / longest
      : 1;

  const w = Math.max(1, Math.round(layout.canvasWidth * renderScale));
  const h = Math.max(1, Math.round(layout.canvasHeight * renderScale));

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return { renderScale };

  ctx.fillStyle = normalizeHexColor(config.backgroundColor, "#FFFFFF");
  ctx.fillRect(0, 0, w, h);

  const frameStyle = config.frame?.style ?? "gallery";
  const showShadow = config.frame?.showShadow ?? true;
  const caption = config.frame?.caption ?? "";

  const frameGeoms = layout.panes.map((pane) =>
    computePaneFrameGeometry(pane, frameStyle)
  );
  const scaledCards = frameGeoms.map((g) => scaleRect(g.cardRect, renderScale));
  const drawnPhotoRects: Rect[] = [];

  for (let i = 0; i < layout.panes.length; i++) {
    const geom = frameGeoms[i];
    const scaledPhotoRect = scaleRect(geom.photoRect, renderScale);
    const paneState = config.panes[i] ?? config.panes[0];
    const sourceId =
      config.sourceMode === "single"
        ? config.panes[0]?.photoId
        : paneState?.photoId;
    const img = sourceId ? loadedImages.get(sourceId) : undefined;

    drawInstantFrameBackdrop(ctx, geom, showShadow, renderScale);

    const photoRect = drawPaneContent(
      ctx,
      geom.photoRect,
      scaledPhotoRect,
      img,
      i,
      config,
      renderScale,
      Boolean(options.hidePlaceholders)
    );
    if (photoRect) drawnPhotoRects.push(photoRect);

    drawInstantFrameOverlay(ctx, geom, caption, renderScale);

    if (layout.keylinePx > 0) {
      const strokeW = Math.max(1, layout.keylinePx * renderScale);
      if (typeof ctx.save === "function") ctx.save();
      ctx.strokeStyle = normalizeHexColor(
        config.passePartout.keylineColor,
        "#CCCCCC"
      );
      ctx.lineWidth = strokeW;
      ctx.strokeRect(
        scaledPhotoRect.x + strokeW / 2,
        scaledPhotoRect.y + strokeW / 2,
        Math.max(1, scaledPhotoRect.width - strokeW),
        Math.max(1, scaledPhotoRect.height - strokeW)
      );
      if (typeof ctx.restore === "function") ctx.restore();
    }
  }

  if (config.grain.amount > 0) {
    drawFilmGrain(
      ctx,
      w,
      h,
      config.grain,
      config.grain.target === "photos" ? drawnPhotoRects : null,
      renderScale
    );
  }

  if (
    options.showSelectionOutline &&
    options.selectedPaneIndex != null &&
    scaledCards[options.selectedPaneIndex]
  ) {
    const sel = scaledCards[options.selectedPaneIndex];
    if (typeof ctx.save === "function") ctx.save();
    ctx.strokeStyle = SELECTION_OUTLINE_COLOR;
    ctx.lineWidth = 2;
    if (typeof ctx.setLineDash === "function") {
      ctx.setLineDash([6, 4]);
    }
    ctx.strokeRect(sel.x + 1, sel.y + 1, sel.width - 2, sel.height - 2);
    if (typeof ctx.restore === "function") ctx.restore();
  }

  return { renderScale };
}

export function sampleMutedColorFromImage(img: HTMLImageElement): string {
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 24;
  sampleCanvas.height = 24;
  const ctx = sampleCanvas.getContext("2d");
  if (!ctx) return "#F5F3EE";
  ctx.drawImage(img, 0, 0, 24, 24);
  const { data } = ctx.getImageData(0, 0, 24, 24);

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
    Math.round(n / count).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function downloadLayoutAsJpeg(
  config: LayoutConfig,
  loadedImages: Map<string, HTMLImageElement>
): string {
  const layout = computeLayout(config);
  const totalPixels = layout.canvasWidth * layout.canvasHeight;
  if (totalPixels > MAX_BROWSER_EXPORT_PIXELS) {
    throw new Error(
      `Canvas size ${layout.canvasWidth}×${layout.canvasHeight} exceeds browser export limit.`
    );
  }

  const exportCanvas = document.createElement("canvas");
  renderLayoutToCanvas(exportCanvas, config, loadedImages, {
    showSelectionOutline: false,
    hidePlaceholders: true,
  });

  const quality = Math.max(
    0.6,
    Math.min(1, config.exportConfig.jpegQuality / 100)
  );
  const dataUrl = exportCanvas.toDataURL("image/jpeg", quality);
  if (!dataUrl || !dataUrl.startsWith("data:image/jpeg")) {
    throw new Error("Browser failed to encode JPEG image.");
  }

  const ratioTag = config.aspectRatio.replace(":", "x");
  const filename = `${config.exportConfig.fileNamePrefix || "borde-export"}_${ratioTag}_${exportCanvas.width}x${exportCanvas.height}.jpg`;

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}
