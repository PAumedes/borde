import { resolvePaneSourceId } from "./assignments";
import {
  assertExportDimensions,
  canvasToJpegBlob,
  createOffscreenCanvas,
  scaleRect,
} from "./canvasUtils";
import { drawFilmStripBackdrop } from "./filmStripRenderer";
import { computePaneFrameGeometry, resolvePaneCaption } from "./frames";
import { drawFilmGrain } from "./grainRenderer";
import {
  drawPaperCardBackdrop,
  drawPaperCardOverlay,
} from "./instantCardRenderer";
import {
  buildCarouselSlideFileName,
  computeCarouselSlideRects,
  computeImagePlacement,
  computeLayout,
} from "./layout";
import type { ComputedLayout, LayoutConfig, Rect } from "./types";

export { sampleMutedColorFromImage } from "./canvasUtils";

export interface RenderOptions {
  /** Maximum canvas dimension for preview scaling (omit for full export resolution) */
  maxDimension?: number;
  /** Currently selected pane index for preview highlight */
  selectedPaneIndex?: number | null;
  /** Whether to draw the active-pane selection outline */
  showSelectionOutline?: boolean;
  /** Whether to draw carousel slide-cut guides in preview (never set for export) */
  showCarouselGuides?: boolean;
  /** Show empty pane placeholders (defaults to true when maxDimension is set) */
  showPlaceholders?: boolean;
  /** Localized placeholder hint text shown on empty panes */
  emptyPaneHint?: string;
}

export interface ContextRenderOptions {
  renderScale: number;
  selectedPaneIndex?: number | null;
  showSelectionOutline?: boolean;
  showCarouselGuides?: boolean;
  showPlaceholders?: boolean;
  emptyPaneHint?: string;
}

function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  index: number,
  renderScale: number,
  hintText: string
): void {
  ctx.save();
  ctx.fillStyle = "rgba(128, 128, 128, 0.14)";
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

  ctx.strokeStyle = "rgba(128, 128, 128, 0.35)";
  ctx.lineWidth = Math.max(1, renderScale);
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(128, 128, 128, 0.75)";
  const fontSize = Math.max(
    11,
    Math.round(Math.min(rect.width, rect.height) * 0.08)
  );
  ctx.font = `500 ${fontSize}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `${index + 1}`,
    rect.x + rect.width / 2,
    rect.y + rect.height / 2 - fontSize * 0.45
  );

  ctx.font = `400 ${Math.max(10, Math.round(fontSize * 0.65))}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.fillText(
    hintText,
    rect.x + rect.width / 2,
    rect.y + rect.height / 2 + fontSize * 0.55
  );
  ctx.restore();
}

function drawKeyline(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  keylinePx: number,
  color: string,
  renderScale: number
): void {
  if (keylinePx <= 0) return;
  const strokeW = Math.min(
    Math.max(1, keylinePx * renderScale),
    Math.min(rect.width, rect.height) / 2
  );
  if (strokeW <= 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeW;
  const half = strokeW / 2;
  ctx.strokeRect(
    rect.x + half,
    rect.y + half,
    Math.max(0, rect.width - strokeW),
    Math.max(0, rect.height - strokeW)
  );
  ctx.restore();
}

function drawSelectedOutline(ctx: CanvasRenderingContext2D, rect: Rect): void {
  ctx.save();
  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  ctx.restore();
}

function drawCarouselSlideGuides(
  ctx: CanvasRenderingContext2D,
  layout: ComputedLayout,
  renderScale: number
): void {
  if (layout.slideCount <= 1) return;
  const h = Math.max(1, Math.round(layout.canvasHeight * renderScale));

  ctx.save();
  // High-contrast vertical swipe-boundary cut lines (white halo + bold blue dashes + edge notches)
  for (let i = 1; i < layout.slideCount; i++) {
    const x = Math.round(i * layout.slideWidth * renderScale);

    // Continuous translucent white casing so the cut line pops on dark photos/mats
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    // Bold blue dashed cut guide (unmistakable on light & dark areas)
    ctx.setLineDash([8, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#2563EB";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    // Top & bottom cut-mark chevrons
    ctx.setLineDash([]);
    ctx.fillStyle = "#2563EB";
    ctx.beginPath();
    ctx.moveTo(x - 6, 0);
    ctx.lineTo(x + 6, 0);
    ctx.lineTo(x, 7);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x - 6, h);
    ctx.lineTo(x + 6, h);
    ctx.lineTo(x, h - 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.setLineDash([]);

  // Crisp slide number pills at top center of each slide
  const badgeH = 18;
  const badgeW = 22;
  ctx.font = '600 11px "Inter", system-ui, -apple-system, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < layout.slideCount; i++) {
    const cx = (i + 0.5) * layout.slideWidth * renderScale;
    const bx = Math.round(cx - badgeW / 2);
    const by = 6;
    ctx.fillStyle = "rgba(18, 18, 20, 0.86)";
    ctx.fillRect(bx, by, badgeW, badgeH);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, badgeW - 1, badgeH - 1);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(String(i + 1), cx, by + badgeH / 2 + 0.5);
  }
  ctx.restore();
}

/**
 * Pure rendering orchestrator: plans frame geometry and sequences
 * background → frame backdrop → photo → frame overlay → keyline → grain → selection.
 */
export function renderLayoutToContext(
  ctx: CanvasRenderingContext2D,
  config: LayoutConfig,
  images: Map<string, HTMLImageElement>,
  options: ContextRenderOptions
): ComputedLayout {
  const layout = computeLayout(config);
  const {
    renderScale,
    selectedPaneIndex = null,
    showSelectionOutline = false,
    showCarouselGuides = false,
    showPlaceholders = false,
  } = options;
  const w = Math.max(1, Math.round(layout.canvasWidth * renderScale));
  const h = Math.max(1, Math.round(layout.canvasHeight * renderScale));

  ctx.save();
  ctx.fillStyle = config.backgroundColor;
  ctx.fillRect(0, 0, w, h);

  const photoClipRects: Rect[] = [];
  const fullWidthSpan =
    layout.panes.length === 1 ? layout.canvasWidth : undefined;

  layout.panes.forEach((pane, idx) => {
    const paneState = config.panes[idx];
    const geom = computePaneFrameGeometry(
      pane,
      config.frame.style,
      config.frame.rotated,
      fullWidthSpan
    );

    // 1. Frame backdrop (under photo)
    if (geom.family === "film-strip") {
      drawFilmStripBackdrop(ctx, geom, idx, renderScale);
    } else if (geom.family === "paper-card") {
      drawPaperCardBackdrop(ctx, geom, config.frame.showShadow, renderScale);
    }

    const scaledPhotoRect = scaleRect(geom.photoRect, renderScale);
    const sourcePhotoId = resolvePaneSourceId(
      config.panes,
      idx,
      config.sourceMode
    );
    const img = sourcePhotoId ? images.get(sourcePhotoId) : undefined;

    // 2. Clipped photo or placeholder
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0 && paneState) {
      const placement = computeImagePlacement(
        geom.photoRect,
        img.naturalWidth,
        img.naturalHeight,
        paneState.fitMode,
        paneState.zoom,
        paneState.panX,
        paneState.panY
      );
      const scaledDraw = scaleRect(placement.drawRect, renderScale);

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        scaledPhotoRect.x,
        scaledPhotoRect.y,
        scaledPhotoRect.width,
        scaledPhotoRect.height
      );
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        scaledDraw.x,
        scaledDraw.y,
        scaledDraw.width,
        scaledDraw.height
      );
      ctx.restore();

      const intersectX = Math.max(scaledPhotoRect.x, scaledDraw.x);
      const intersectY = Math.max(scaledPhotoRect.y, scaledDraw.y);
      const intersectR = Math.min(
        scaledPhotoRect.x + scaledPhotoRect.width,
        scaledDraw.x + scaledDraw.width
      );
      const intersectB = Math.min(
        scaledPhotoRect.y + scaledPhotoRect.height,
        scaledDraw.y + scaledDraw.height
      );
      if (intersectR > intersectX && intersectB > intersectY) {
        photoClipRects.push({
          x: intersectX,
          y: intersectY,
          width: intersectR - intersectX,
          height: intersectB - intersectY,
        });
      }
    } else if (showPlaceholders) {
      drawPlaceholder(
        ctx,
        scaledPhotoRect,
        idx,
        renderScale,
        options.emptyPaneHint ?? "Click to add photo"
      );
    }

    // 3. Frame overlay (recessed aperture depth + archival caption)
    if (geom.family === "paper-card") {
      const paneCaption = resolvePaneCaption(paneState, config.frame.caption);
      drawPaperCardOverlay(ctx, geom, paneCaption, renderScale);
    }

    // 4. Keyline stroke
    if (geom.family === "gallery") {
      drawKeyline(
        ctx,
        scaledPhotoRect,
        layout.keylinePx,
        config.passePartout.keylineColor,
        renderScale
      );
    }

    // 5. Preview selection outline
    if (showSelectionOutline && selectedPaneIndex === idx) {
      drawSelectedOutline(ctx, scaleRect(geom.cardRect, renderScale));
    }
  });

  // 6. Film grain
  if (config.grain.amount > 0) {
    const clip = config.grain.target === "photos" ? photoClipRects : null;
    if (config.grain.target === "canvas" || photoClipRects.length > 0) {
      drawFilmGrain(ctx, w, h, config.grain, renderScale, clip);
    }
  }

  // 7. Carousel slide-cut guides (preview only — never baked into exported JPEGs)
  if (showCarouselGuides && layout.slideCount > 1) {
    drawCarouselSlideGuides(ctx, layout, renderScale);
  }

  ctx.restore();
  return layout;
}

/**
 * Sizes an HTMLCanvasElement for preview or export and renders the layout to it.
 */
export function renderLayoutToCanvas(
  canvas: HTMLCanvasElement,
  config: LayoutConfig,
  images: Map<string, HTMLImageElement>,
  options: RenderOptions = {}
): ComputedLayout {
  const layout = computeLayout(config);
  const maxDim = options.maxDimension;
  const renderScale = maxDim
    ? Math.min(1, maxDim / Math.max(layout.canvasWidth, layout.canvasHeight))
    : 1;

  canvas.width = Math.max(1, Math.round(layout.canvasWidth * renderScale));
  canvas.height = Math.max(1, Math.round(layout.canvasHeight * renderScale));

  const ctx = canvas.getContext("2d");
  if (!ctx) return layout;

  return renderLayoutToContext(ctx, config, images, {
    renderScale,
    selectedPaneIndex: options.selectedPaneIndex ?? null,
    showSelectionOutline: options.showSelectionOutline ?? false,
    showCarouselGuides: options.showCarouselGuides ?? false,
    showPlaceholders: options.showPlaceholders ?? Boolean(maxDim),
    emptyPaneHint: options.emptyPaneHint,
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Renders full-resolution layout asynchronously via toBlob() and triggers browser JPEG download(s).
 * For carousels (slideCount > 1), slices the seamless panoramic canvas into individual slide JPEGs.
 */
export async function downloadLayoutAsJpeg(
  config: LayoutConfig,
  images: Map<string, HTMLImageElement>
): Promise<{ filenames: string[]; slideCount: number }> {
  const layout = computeLayout(config);
  assertExportDimensions(layout.canvasWidth, layout.canvasHeight);

  const canvas = createOffscreenCanvas(layout.canvasWidth, layout.canvasHeight);
  if (!canvas) {
    throw new Error("Unable to create 2D canvas context for export.");
  }

  renderLayoutToCanvas(canvas, config, images, {
    showSelectionOutline: false,
    showCarouselGuides: false,
    showPlaceholders: false,
  });

  if (layout.slideCount <= 1) {
    const blob = await canvasToJpegBlob(canvas, config.exportConfig.jpegQuality);
    const ratioSlug = config.aspectRatio.replace(/[^a-zA-Z0-9]+/g, "-");
    const prefix = (config.exportConfig.fileNamePrefix || "borde")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-");
    const filename = `${prefix}-${ratioSlug}-${layout.canvasWidth}x${layout.canvasHeight}.jpg`;
    triggerBlobDownload(blob, filename);
    return { filenames: [filename], slideCount: 1 };
  }

  const slideCanvas = createOffscreenCanvas(layout.slideWidth, layout.canvasHeight);
  const slideCtx = slideCanvas?.getContext("2d");
  if (!slideCanvas || !slideCtx) {
    throw new Error("Unable to create 2D canvas context for carousel slicing.");
  }

  const slideRects = computeCarouselSlideRects(layout);
  const filenames: string[] = [];

  for (let i = 0; i < slideRects.length; i++) {
    const sr = slideRects[i];
    slideCtx.clearRect(0, 0, sr.width, sr.height);
    slideCtx.drawImage(
      canvas,
      sr.x,
      sr.y,
      sr.width,
      sr.height,
      0,
      0,
      sr.width,
      sr.height
    );
    const blob = await canvasToJpegBlob(
      slideCanvas,
      config.exportConfig.jpegQuality
    );
    const filename = buildCarouselSlideFileName(
      config.exportConfig.fileNamePrefix,
      config.aspectRatio,
      i,
      slideRects.length
    );
    triggerBlobDownload(blob, filename);
    filenames.push(filename);
    if (i < slideRects.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }

  return { filenames, slideCount: slideRects.length };
}
