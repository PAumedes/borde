import type {
  AspectRatioId,
  AspectRatioPreset,
  ComputedLayout,
  FitMode,
  ImagePlacement,
  LayoutConfig,
  PaneState,
  Rect,
  TemplateDefinition,
  TemplateId,
} from "./types";

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const MIN_CAROUSEL_SLIDES = 1;
export const MAX_CAROUSEL_SLIDES = 10;
export const MIN_CUSTOM_DIM = 200;
export const MAX_CUSTOM_DIM = 6000;
const MIN_SPLIT_RATIO = 0.2;

export const ASPECT_RATIO_PRESETS: readonly AspectRatioPreset[] = Object.freeze(
  (
    [
  {
    id: "4:5",
    label: "IG Post (4:5)",
    shortLabel: "4:5",
    description: "1080 × 1350 · Default feed portrait",
    width: 1080,
    height: 1350,
  },
  {
    id: "3:4",
    label: "IG Tall Post (3:4)",
    shortLabel: "3:4",
    description: "1080 × 1440 · Tallest IG app feed",
    width: 1080,
    height: 1440,
  },
  {
    id: "1:1",
    label: "Square (1:1)",
    shortLabel: "1:1",
    description: "1080 × 1080 · Classic square",
    width: 1080,
    height: 1080,
  },
  {
    id: "1.91:1",
    label: "Landscape (1.91:1)",
    shortLabel: "1.91:1",
    description: "1080 × 566 · Wide feed post",
    width: 1080,
    height: 566,
  },
  {
    id: "9:16",
    label: "IG Story (9:16)",
    shortLabel: "9:16",
    description: "1080 × 1920 · Stories & Reels",
    width: 1080,
    height: 1920,
  },
  {
    id: "custom",
    label: "Custom",
    shortLabel: "Custom",
    description: "Custom output pixel dimensions",
    width: 1080,
    height: 1350,
  },
    ] satisfies AspectRatioPreset[]
  ).map((preset) => Object.freeze(preset))
);

export const TEMPLATES: readonly TemplateDefinition[] = Object.freeze(
  (
    [
  {
    id: "single",
    label: "Single",
    category: "single",
    paneCount: 1,
    supportsSplitRatio: false,
    defaultSplitRatio: 0.5,
  },
  {
    id: "diptych-col",
    label: "Dupla · Side by Side",
    category: "diptych",
    paneCount: 2,
    supportsSplitRatio: true,
    defaultSplitRatio: 0.5,
  },
  {
    id: "diptych-row",
    label: "Dupla · Stacked",
    category: "diptych",
    paneCount: 2,
    supportsSplitRatio: true,
    defaultSplitRatio: 0.5,
  },
  {
    id: "diptych-detail",
    label: "Dupla · Full + Detail",
    category: "diptych",
    paneCount: 2,
    supportsSplitRatio: true,
    defaultSplitRatio: 0.66,
  },
  {
    id: "triptych-col",
    label: "Triptych · 3 Columns",
    category: "triptych",
    paneCount: 3,
    supportsSplitRatio: false,
    defaultSplitRatio: 0.5,
  },
  {
    id: "triptych-row",
    label: "Triptych · 3 Rows",
    category: "triptych",
    paneCount: 3,
    supportsSplitRatio: false,
    defaultSplitRatio: 0.5,
  },
  {
    id: "triptych-feature-left",
    label: "Triptych · Feature Left",
    category: "triptych",
    paneCount: 3,
    supportsSplitRatio: true,
    defaultSplitRatio: 0.58,
  },
  {
    id: "triptych-feature-top",
    label: "Triptych · Feature Top",
    category: "triptych",
    paneCount: 3,
    supportsSplitRatio: true,
    defaultSplitRatio: 0.58,
  },
  {
    id: "quad-grid",
    label: "Quad · 2×2 Grid",
    category: "quad",
    paneCount: 4,
    supportsSplitRatio: false,
    defaultSplitRatio: 0.5,
  },
    ] satisfies TemplateDefinition[]
  ).map((tpl) => Object.freeze(tpl))
);

export const BACKGROUND_SWATCHES: readonly {
  readonly label: string;
  readonly hex: string;
}[] = Object.freeze(
  [
    { label: "Pure White", hex: "#FFFFFF" },
    { label: "Gallery Warm", hex: "#F5F3EE" },
    { label: "Soft Gray", hex: "#E5E5E5" },
    { label: "Charcoal", hex: "#1A1A1A" },
    { label: "Pure Black", hex: "#000000" },
  ].map((swatch) => Object.freeze(swatch))
);

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getAspectPreset(id: AspectRatioId): AspectRatioPreset {
  return (
    ASPECT_RATIO_PRESETS.find((p) => p.id === id) ?? ASPECT_RATIO_PRESETS[0]
  );
}

export function getTemplateDef(id: TemplateId): TemplateDefinition {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export function createDefaultPane(photoId: string | null = null): PaneState {
  return {
    photoId,
    fitMode: "cover",
    zoom: 1,
    panX: 0,
    panY: 0,
  };
}

export function createDefaultConfig(): LayoutConfig {
  return {
    aspectRatio: "4:5",
    customWidth: 1080,
    customHeight: 1350,
    scale: 1,
    carouselSlides: 1,
    template: "single",
    splitRatio: 0.5,
    sourceMode: "multi",
    backgroundColor: "#FFFFFF",
    passePartout: {
      marginPercent: 6,
      galleryOffsetPercent: 0,
      gutterPx: 18,
      keylinePx: 0,
      keylineColor: "#CCCCCC",
    },
    frame: {
      style: "gallery",
      caption: "",
      showShadow: true,
      rotated: false,
    },
    grain: {
      amount: 0,
      size: 1.2,
      roughness: 50,
      monochrome: true,
      target: "photos",
    },
    panes: [
      createDefaultPane(),
      createDefaultPane(),
      createDefaultPane(),
      createDefaultPane(),
    ],
    exportConfig: {
      mode: "jpeg",
      jpegQuality: 90,
      convertToSrgb: true,
      fileNamePrefix: "ig-export",
    },
  };
}

export function resolveCanvasDimensions(config: LayoutConfig): {
  width: number;
  height: number;
} {
  if (config.aspectRatio === "custom") {
    const baseW = clamp(
      Math.round(config.customWidth),
      MIN_CUSTOM_DIM,
      MAX_CUSTOM_DIM
    );
    const baseH = clamp(
      Math.round(config.customHeight),
      MIN_CUSTOM_DIM,
      MAX_CUSTOM_DIM
    );
    return {
      width: baseW * config.scale,
      height: baseH * config.scale,
    };
  }
  const preset = getAspectPreset(config.aspectRatio);
  return {
    width: preset.width * config.scale,
    height: preset.height * config.scale,
  };
}

export function normalizeCarouselSlides(slides: number | undefined): number {
  if (typeof slides !== "number" || !Number.isFinite(slides)) {
    return MIN_CAROUSEL_SLIDES;
  }
  return clamp(Math.round(slides), MIN_CAROUSEL_SLIDES, MAX_CAROUSEL_SLIDES);
}

export function computeCarouselSlideRects(layout: ComputedLayout): Rect[] {
  const count = normalizeCarouselSlides(layout.slideCount);
  const rects: Rect[] = [];
  for (let i = 0; i < count; i++) {
    rects.push({
      x: i * layout.slideWidth,
      y: 0,
      width: layout.slideWidth,
      height: layout.canvasHeight,
    });
  }
  return rects;
}

export function buildCarouselSlideFileName(
  fileNamePrefix: string,
  aspectRatio: AspectRatioId,
  slideIndex: number,
  slideCount: number
): string {
  const prefix = (fileNamePrefix || "borde")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-");
  const ratioSlug = aspectRatio.replace(/[^a-zA-Z0-9]+/g, "x");
  const pad = String(slideIndex + 1).padStart(2, "0");
  const total = String(slideCount).padStart(2, "0");
  return `${prefix || "borde"}_${ratioSlug}_slide-${pad}-of-${total}.jpg`;
}

export function computeLayout(config: LayoutConfig): ComputedLayout {
  const { width: slideWidth, height: canvasHeight } =
    resolveCanvasDimensions(config);
  const slideCount = normalizeCarouselSlides(config.carouselSlides);
  const canvasWidth = slideWidth * slideCount;
  const shortSide = Math.min(slideWidth, canvasHeight);

  const marginPct = clamp(config.passePartout.marginPercent, 0, 35);
  const galleryOffsetPct = clamp(
    config.passePartout.galleryOffsetPercent,
    0,
    18
  );

  const baseMargin = Math.round((shortSide * marginPct) / 100);
  const extraBottom = Math.round((shortSide * galleryOffsetPct) / 100);

  const margins = {
    top: baseMargin,
    right: baseMargin,
    bottom: baseMargin + extraBottom,
    left: baseMargin,
  };

  const innerBounds: Rect = {
    x: margins.left,
    y: margins.top,
    width: Math.max(1, canvasWidth - margins.left - margins.right),
    height: Math.max(1, canvasHeight - margins.top - margins.bottom),
  };

  const gutterPx = Math.round(
    clamp(config.passePartout.gutterPx, 0, 120) * config.scale
  );
  const keylinePx = Math.round(
    clamp(config.passePartout.keylinePx, 0, 16) * config.scale
  );

  const ratio = clamp(config.splitRatio, MIN_SPLIT_RATIO, 1 - MIN_SPLIT_RATIO);
  const panes = computeTemplatePanes(
    config.template,
    innerBounds,
    gutterPx,
    ratio
  );

  return {
    canvasWidth,
    canvasHeight,
    slideCount,
    slideWidth,
    margins,
    innerBounds,
    gutterPx,
    keylinePx,
    panes,
  };
}

const MIN_SPLIT_PANE_PX = 16;

function minimumSplitPaneSize(span: number, segments: number): number {
  return Math.max(1, Math.min(MIN_SPLIT_PANE_PX, Math.floor(span / segments)));
}

function capAxisGutter(
  totalSpan: number,
  requestedGutter: number,
  segments: number
): number {
  const gaps = Math.max(1, segments - 1);
  const reserved = minimumSplitPaneSize(totalSpan, segments) * segments;
  const maxGutter = Math.max(0, Math.floor((totalSpan - reserved) / gaps));
  return clamp(requestedGutter, 0, maxGutter);
}

type Axis = "x" | "y";

function splitAxisTwo(
  bounds: Rect,
  axis: Axis,
  gutter: number,
  ratio?: number
): [Rect, Rect] {
  const { x, y, width, height } = bounds;
  const total = axis === "x" ? width : height;
  const minPane = minimumSplitPaneSize(total, 2);
  const effGutter = ratio === undefined
    ? capAxisGutter(total, gutter, 2)
    : clamp(gutter, 0, Math.max(0, total - Math.ceil(minPane / MIN_SPLIT_RATIO)));
  const avail = Math.max(2, total - effGutter);
  const first = clamp(Math.round(avail * (ratio ?? 0.5)), minPane, avail - minPane);
  const second = avail - first;
  if (axis === "x") {
    return [
      { x, y, width: first, height },
      { x: x + first + effGutter, y, width: second, height },
    ];
  }
  return [
    { x, y, width, height: first },
    { x, y: y + first + effGutter, width, height: second },
  ];
}

function splitAxisThree(
  bounds: Rect,
  axis: Axis,
  gutter: number
): [Rect, Rect, Rect] {
  const { x, y, width, height } = bounds;
  const total = axis === "x" ? width : height;
  const effGutter = capAxisGutter(total, gutter, 3);
  const avail = Math.max(3, total - effGutter * 2);
  const s1 = Math.floor(avail / 3);
  const s2 = Math.floor(avail / 3);
  const s3 = avail - s1 - s2;
  if (axis === "x") {
    return [
      { x, y, width: s1, height },
      { x: x + s1 + effGutter, y, width: s2, height },
      { x: x + s1 + s2 + effGutter * 2, y, width: s3, height },
    ];
  }
  return [
    { x, y, width, height: s1 },
    { x, y: y + s1 + effGutter, width, height: s2 },
    { x, y: y + s1 + s2 + effGutter * 2, width, height: s3 },
  ];
}

function splitTwoHorizontal(
  bounds: Rect,
  gutter: number,
  ratio?: number
): [Rect, Rect] {
  return splitAxisTwo(bounds, "x", gutter, ratio);
}

function splitTwoVertical(
  bounds: Rect,
  gutter: number,
  ratio?: number
): [Rect, Rect] {
  return splitAxisTwo(bounds, "y", gutter, ratio);
}

function splitThreeHorizontal(bounds: Rect, gutter: number): [Rect, Rect, Rect] {
  return splitAxisThree(bounds, "x", gutter);
}

function splitThreeVertical(bounds: Rect, gutter: number): [Rect, Rect, Rect] {
  return splitAxisThree(bounds, "y", gutter);
}

function computeTemplatePanes(
  template: TemplateId,
  bounds: Rect,
  gutter: number,
  ratio: number
): Rect[] {
  switch (template) {
    case "single":
      return [{ ...bounds }];

    case "diptych-col":
      return splitTwoHorizontal(bounds, gutter, ratio);

    case "diptych-row":
      return splitTwoVertical(bounds, gutter, ratio);

    case "diptych-detail":
      // Portrait canvas -> stacked full + detail; landscape/square -> side-by-side
      return bounds.height >= bounds.width
        ? splitTwoVertical(bounds, gutter, ratio)
        : splitTwoHorizontal(bounds, gutter, ratio);

    case "triptych-col":
      return splitThreeHorizontal(bounds, gutter);

    case "triptych-row":
      return splitThreeVertical(bounds, gutter);

    case "triptych-feature-left": {
      const [leftPane, rightCol] = splitTwoHorizontal(bounds, gutter, ratio);
      const [rightTop, rightBottom] = splitTwoVertical(rightCol, gutter);
      return [leftPane, rightTop, rightBottom];
    }

    case "triptych-feature-top": {
      const [topPane, bottomRow] = splitTwoVertical(bounds, gutter, ratio);
      const [bottomLeft, bottomRight] = splitTwoHorizontal(
        bottomRow,
        gutter
      );
      return [topPane, bottomLeft, bottomRight];
    }

    case "quad-grid": {
      const [topRow, bottomRow] = splitTwoVertical(bounds, gutter);
      const [topLeft, topRight] = splitTwoHorizontal(topRow, gutter);
      const [bottomLeft, bottomRight] = splitTwoHorizontal(
        bottomRow,
        gutter
      );
      return [topLeft, topRight, bottomLeft, bottomRight];
    }
  }
}

/**
 * Computes where a source image should be drawn inside a target pane rect,
 * honoring fitMode ("cover" or "contain"), zoom, and normalized pan (-1..1).
 */
export function computeImagePlacement(
  pane: Rect,
  imageWidth: number,
  imageHeight: number,
  fitMode: FitMode,
  zoom: number,
  panX: number,
  panY: number
): ImagePlacement {
  const safeImgW = Math.max(1, imageWidth);
  const safeImgH = Math.max(1, imageHeight);
  const safeZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);

  const scaleX = pane.width / safeImgW;
  const scaleY = pane.height / safeImgH;
  const baseScale =
    fitMode === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

  const finalScale = baseScale * safeZoom;
  const drawW = safeImgW * finalScale;
  const drawH = safeImgH * finalScale;

  const overflowX = Math.max(0, (drawW - pane.width) / 2);
  const overflowY = Math.max(0, (drawH - pane.height) / 2);

  const clampedPanX = clamp(panX, -1, 1);
  const clampedPanY = clamp(panY, -1, 1);

  const centerX = pane.x + pane.width / 2;
  const centerY = pane.y + pane.height / 2;

  const drawX = centerX - drawW / 2 + clampedPanX * overflowX;
  const drawY = centerY - drawH / 2 + clampedPanY * overflowY;

  return {
    scale: finalScale,
    drawRect: {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    },
  };
}

/**
 * Converts a pointer drag distance in canvas pixels into normalized pan deltas (-1..1)
 * so the dragged photograph tracks the user's cursor 1:1 without over-sensitivity.
 */
export function computeDragPanDelta(
  dragCanvasDx: number,
  dragCanvasDy: number,
  pane: Rect,
  imageWidth: number,
  imageHeight: number,
  fitMode: FitMode,
  zoom: number
): { dPanX: number; dPanY: number } {
  const safeImgW = Math.max(1, imageWidth);
  const safeImgH = Math.max(1, imageHeight);
  const safeZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);

  const scaleX = pane.width / safeImgW;
  const scaleY = pane.height / safeImgH;
  const baseScale =
    fitMode === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const finalScale = baseScale * safeZoom;

  const overflowX = Math.max(0, (safeImgW * finalScale - pane.width) / 2);
  const overflowY = Math.max(0, (safeImgH * finalScale - pane.height) / 2);

  return {
    dPanX: overflowX > 0.5 ? dragCanvasDx / overflowX : 0,
    dPanY: overflowY > 0.5 ? dragCanvasDy / overflowY : 0,
  };
}
