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

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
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
];

export const TEMPLATES: TemplateDefinition[] = [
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
];

export const BACKGROUND_SWATCHES = [
  { label: "Pure White", hex: "#FFFFFF" },
  { label: "Gallery Warm", hex: "#F5F3EE" },
  { label: "Soft Gray", hex: "#E5E5E5" },
  { label: "Charcoal", hex: "#1A1A1A" },
  { label: "Pure Black", hex: "#000000" },
];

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
    grain: {
      amount: 0,
      size: 1.2,
      roughness: 50,
      monochrome: true,
      target: "photos",
    },
    panes: [createDefaultPane(), createDefaultPane(), createDefaultPane()],
    exportConfig: {
      mode: "jpeg",
      jpegQuality: 90,
      convertToSrgb: true,
      flattenOriginalUntouched: true,
      fileNamePrefix: "ig-export",
    },
  };
}

export function resolveCanvasDimensions(config: LayoutConfig): {
  width: number;
  height: number;
} {
  if (config.aspectRatio === "custom") {
    return {
      width: Math.max(100, Math.round(config.customWidth) * config.scale),
      height: Math.max(100, Math.round(config.customHeight) * config.scale),
    };
  }
  const preset = getAspectPreset(config.aspectRatio);
  return {
    width: preset.width * config.scale,
    height: preset.height * config.scale,
  };
}

export function computeLayout(config: LayoutConfig): ComputedLayout {
  const { width: canvasWidth, height: canvasHeight } =
    resolveCanvasDimensions(config);
  const shortSide = Math.min(canvasWidth, canvasHeight);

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

  const ratio = clamp(config.splitRatio, 0.2, 0.8);
  const panes = computeTemplatePanes(
    config.template,
    innerBounds,
    gutterPx,
    ratio
  );

  return {
    canvasWidth,
    canvasHeight,
    margins,
    innerBounds,
    gutterPx,
    keylinePx,
    panes,
  };
}

function computeTemplatePanes(
  template: TemplateId,
  bounds: Rect,
  gutter: number,
  ratio: number
): Rect[] {
  const { x, y, width, height } = bounds;

  switch (template) {
    case "single":
      return [{ x, y, width, height }];

    case "diptych-col": {
      const availW = Math.max(2, width - gutter);
      const leftW = Math.round(availW * ratio);
      const rightW = availW - leftW;
      return [
        { x, y, width: leftW, height },
        { x: x + leftW + gutter, y, width: rightW, height },
      ];
    }

    case "diptych-row": {
      const availH = Math.max(2, height - gutter);
      const topH = Math.round(availH * ratio);
      const bottomH = availH - topH;
      return [
        { x, y, width, height: topH },
        { x, y: y + topH + gutter, width, height: bottomH },
      ];
    }

    case "diptych-detail": {
      // Portrait canvas -> stacked full + detail; landscape/square -> side-by-side
      if (height >= width) {
        const availH = Math.max(2, height - gutter);
        const topH = Math.round(availH * ratio);
        const bottomH = availH - topH;
        return [
          { x, y, width, height: topH },
          { x, y: y + topH + gutter, width, height: bottomH },
        ];
      }
      const availW = Math.max(2, width - gutter);
      const leftW = Math.round(availW * ratio);
      const rightW = availW - leftW;
      return [
        { x, y, width: leftW, height },
        { x: x + leftW + gutter, y, width: rightW, height },
      ];
    }

    case "triptych-col": {
      const availW = Math.max(3, width - gutter * 2);
      const col1 = Math.floor(availW / 3);
      const col2 = Math.floor(availW / 3);
      const col3 = availW - col1 - col2;
      return [
        { x, y, width: col1, height },
        { x: x + col1 + gutter, y, width: col2, height },
        { x: x + col1 + col2 + gutter * 2, y, width: col3, height },
      ];
    }

    case "triptych-row": {
      const availH = Math.max(3, height - gutter * 2);
      const row1 = Math.floor(availH / 3);
      const row2 = Math.floor(availH / 3);
      const row3 = availH - row1 - row2;
      return [
        { x, y, width, height: row1 },
        { x, y: y + row1 + gutter, width, height: row2 },
        { x, y: y + row1 + row2 + gutter * 2, width, height: row3 },
      ];
    }

    case "triptych-feature-left": {
      const availW = Math.max(2, width - gutter);
      const leftW = Math.round(availW * ratio);
      const rightW = availW - leftW;
      const availH = Math.max(2, height - gutter);
      const rightTopH = Math.floor(availH / 2);
      const rightBottomH = availH - rightTopH;
      const rightX = x + leftW + gutter;
      return [
        { x, y, width: leftW, height },
        { x: rightX, y, width: rightW, height: rightTopH },
        {
          x: rightX,
          y: y + rightTopH + gutter,
          width: rightW,
          height: rightBottomH,
        },
      ];
    }

    case "triptych-feature-top": {
      const availH = Math.max(2, height - gutter);
      const topH = Math.round(availH * ratio);
      const bottomH = availH - topH;
      const availW = Math.max(2, width - gutter);
      const bottomLeftW = Math.floor(availW / 2);
      const bottomRightW = availW - bottomLeftW;
      const bottomY = y + topH + gutter;
      return [
        { x, y, width, height: topH },
        { x, y: bottomY, width: bottomLeftW, height: bottomH },
        {
          x: x + bottomLeftW + gutter,
          y: bottomY,
          width: bottomRightW,
          height: bottomH,
        },
      ];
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
  const safeZoom = clamp(zoom, 1, 5);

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
