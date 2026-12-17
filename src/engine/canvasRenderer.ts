import { computeImagePlacement, computeLayout } from "./layout";
import type { GrainConfig, LayoutConfig, Rect } from "./types";

export interface RenderOptions {
  selectedPaneIndex?: number | null;
  showSelectionOutline?: boolean;
  /** Maximum longest side in px for fast preview rendering; omit for full export resolution */
  maxDimension?: number;
}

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

function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grain: GrainConfig,
  clipRects: Rect[] | null,
  renderScale: number
) {
  if (grain.amount <= 0) return;

  // Coarser grain size = smaller offscreen noise grid upscaled smoothly
  const grainScale = Math.max(0.5, grain.size * Math.max(0.5, renderScale));
  const noiseW = Math.max(16, Math.round(width / grainScale));
  const noiseH = Math.max(16, Math.round(height / grainScale));

  const offscreen = document.createElement("canvas");
  offscreen.width = noiseW;
  offscreen.height = noiseH;
  const octx = offscreen.getContext("2d");
  if (!octx) return;

  const imgData = octx.createImageData(noiseW, noiseH);
  const data = imgData.data;
  const rand = mulberry32(1337);

  // Roughness controls contrast/clumpiness of the noise distribution
  const contrast = 0.55 + (grain.roughness / 100) * 1.35;
  const strength = (grain.amount / 100) * 115 * contrast;

  for (let i = 0; i < data.length; i += 4) {
    // Approximate Gaussian via sum of 3 uniforms centered at 0
    const g1 = (rand() + rand() + rand() - 1.5) * 1.15;
    if (grain.monochrome) {
      const v = Math.max(0, Math.min(255, Math.round(128 + g1 * strength)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    } else {
      const g2 = (rand() + rand() + rand() - 1.5) * 1.15;
      const g3 = (rand() + rand() + rand() - 1.5) * 1.15;
      data[i] = Math.max(0, Math.min(255, Math.round(128 + g1 * strength)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(128 + g2 * strength)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(128 + g3 * strength)));
    }
    data[i + 3] = 255;
  }

  octx.putImageData(imgData, 0, 0);

  ctx.save();
  if (clipRects && clipRects.length > 0) {
    ctx.beginPath();
    for (const r of clipRects) {
      ctx.rect(r.x, r.y, r.width, r.height);
    }
    ctx.clip();
  }
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = Math.min(1, 0.25 + (grain.amount / 100) * 0.75);
  ctx.imageSmoothingEnabled = grain.size >= 1.1;
  ctx.drawImage(offscreen, 0, 0, width, height);
  ctx.restore();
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

  // 1. Background / passe-partout
  ctx.fillStyle = config.backgroundColor;
  ctx.fillRect(0, 0, w, h);

  const scaledPanes: Rect[] = layout.panes.map((p) => ({
    x: p.x * renderScale,
    y: p.y * renderScale,
    width: p.width * renderScale,
    height: p.height * renderScale,
  }));

  // 2. Draw each pane
  for (let i = 0; i < layout.panes.length; i++) {
    const pane = layout.panes[i];
    const scaledPane = scaledPanes[i];
    const paneState = config.panes[i] ?? config.panes[0];

    const sourceId =
      config.sourceMode === "single"
        ? config.panes[0]?.photoId
        : paneState?.photoId;
    const img = sourceId ? loadedImages.get(sourceId) : undefined;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scaledPane.x, scaledPane.y, scaledPane.width, scaledPane.height);
    ctx.clip();

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const placement = computeImagePlacement(
        pane,
        img.naturalWidth,
        img.naturalHeight,
        paneState.fitMode,
        paneState.zoom,
        paneState.panX,
        paneState.panY
      );
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        placement.drawRect.x * renderScale,
        placement.drawRect.y * renderScale,
        placement.drawRect.width * renderScale,
        placement.drawRect.height * renderScale
      );
    } else {
      ctx.fillStyle = "#2b2b2b";
      ctx.fillRect(
        scaledPane.x,
        scaledPane.y,
        scaledPane.width,
        scaledPane.height
      );
      ctx.fillStyle = "#7a7a7a";
      ctx.font = `${Math.max(12, Math.round(18 * renderScale))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `Pane ${i + 1}`,
        scaledPane.x + scaledPane.width / 2,
        scaledPane.y + scaledPane.height / 2
      );
    }
    ctx.restore();

    // 3. Keyline stroke inside pane
    if (layout.keylinePx > 0) {
      const strokeW = Math.max(1, layout.keylinePx * renderScale);
      ctx.save();
      ctx.strokeStyle = config.passePartout.keylineColor;
      ctx.lineWidth = strokeW;
      ctx.strokeRect(
        scaledPane.x + strokeW / 2,
        scaledPane.y + strokeW / 2,
        scaledPane.width - strokeW,
        scaledPane.height - strokeW
      );
      ctx.restore();
    }
  }

  // 4. Film grain pass
  if (config.grain.amount > 0) {
    drawFilmGrain(
      ctx,
      w,
      h,
      config.grain,
      config.grain.target === "photos" ? scaledPanes : null,
      renderScale
    );
  }

  // 5. Optional selection outline in interactive preview
  if (
    options.showSelectionOutline &&
    options.selectedPaneIndex != null &&
    scaledPanes[options.selectedPaneIndex]
  ) {
    const sel = scaledPanes[options.selectedPaneIndex];
    ctx.save();
    ctx.strokeStyle = "#2680eb";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(sel.x + 1, sel.y + 1, sel.width - 2, sel.height - 2);
    ctx.restore();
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
  r = Math.round(r / count);
  g = Math.round(g / count);
  b = Math.round(b / count);

  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function downloadLayoutAsJpeg(
  config: LayoutConfig,
  loadedImages: Map<string, HTMLImageElement>
): string {
  const exportCanvas = document.createElement("canvas");
  renderLayoutToCanvas(exportCanvas, config, loadedImages, {
    showSelectionOutline: false,
  });

  const quality = Math.max(0.6, Math.min(1, config.exportConfig.jpegQuality / 100));
  const dataUrl = exportCanvas.toDataURL("image/jpeg", quality);

  const ratioTag = config.aspectRatio.replace(":", "x");
  const filename = `${config.exportConfig.fileNamePrefix || "ig-export"}_${ratioTag}_${exportCanvas.width}x${exportCanvas.height}.jpg`;

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}
