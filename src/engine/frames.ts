import type { FrameStyleId, Rect } from "./types";

export interface FrameStyleDefinition {
  readonly id: FrameStyleId;
  readonly cardWidthMm: number | null;
  readonly cardHeightMm: number | null;
  readonly topRatio: number;
  readonly sideRatio: number;
  readonly bottomRatio: number;
  readonly cornerRadiusRatio: number;
  readonly paperColor: string;
  readonly captionColor: string;
  readonly hasDropShadow: boolean;
  readonly hasInnerShadow: boolean;
}

export interface PaneFrameGeometry {
  styleId: FrameStyleId;
  cardRect: Rect;
  photoRect: Rect;
  chinRect: Rect | null;
  paperColor: string;
  captionColor: string;
  cornerRadiusPx: number;
  hasDropShadow: boolean;
  hasInnerShadow: boolean;
  sprockets: Rect[];
}

export const FRAME_STYLES: readonly FrameStyleDefinition[] = Object.freeze(
  (
    [
      {
        id: "gallery",
        cardWidthMm: null,
        cardHeightMm: null,
        topRatio: 0,
        sideRatio: 0,
        bottomRatio: 0,
        cornerRadiusRatio: 0,
        paperColor: "transparent",
        captionColor: "#666666",
        hasDropShadow: false,
        hasInnerShadow: false,
      },
      {
        id: "polaroid-600",
        // Classic Polaroid 600: 88.9 × 107.9 mm card, 78.9 × 78.9 mm square image
        cardWidthMm: 88.9,
        cardHeightMm: 107.9,
        topRatio: 5.0 / 107.9,
        sideRatio: 5.0 / 88.9,
        bottomRatio: 24.0 / 107.9,
        cornerRadiusRatio: 0.012,
        paperColor: "#F7F5F0",
        captionColor: "#5C5852",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-mini",
        // Fujifilm Instax Mini: 54 × 86 mm card, 46 × 62 mm portrait image
        cardWidthMm: 54,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 4 / 54,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.026,
        paperColor: "#FAFAF8",
        captionColor: "#5A5A5A",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-square",
        // Fujifilm Instax Square: 72 × 86 mm card, 62 × 62 mm square image
        cardWidthMm: 72,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 5 / 72,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.02,
        paperColor: "#FAFAF8",
        captionColor: "#5A5A5A",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-wide",
        // Fujifilm Instax Wide: 108 × 86 mm card, 99 × 62 mm panoramic image
        cardWidthMm: 108,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 4.5 / 108,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.015,
        paperColor: "#FAFAF8",
        captionColor: "#5A5A5A",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "diapo-ektachrome",
        // Classic 35mm Kodak Ektachrome cardboard slide mount: 50 × 50 mm square, 36 × 24 mm aperture
        cardWidthMm: 50,
        cardHeightMm: 50,
        topRatio: 13 / 50,
        sideRatio: 7 / 50,
        bottomRatio: 13 / 50,
        cornerRadiusRatio: 0.032,
        paperColor: "#ECE8DF",
        captionColor: "#3D3A36",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "film-35mm",
        // Full-width continuous 35mm Kodak Portra 400 strip (35mm tall, 36×24mm 3:2 gate)
        cardWidthMm: 52,
        cardHeightMm: 35,
        topRatio: 0.165,
        sideRatio: 0.04,
        bottomRatio: 0.165,
        cornerRadiusRatio: 0,
        paperColor: "#0B0907",
        captionColor: "#F0B67A",
        hasDropShadow: false,
        hasInnerShadow: false,
      },
      {
        id: "film-70mm",
        // Full-width continuous 70mm cinema strip (panoramic 5-perf 65/70mm gate)
        cardWidthMm: 78,
        cardHeightMm: 40,
        topRatio: 0.155,
        sideRatio: 0.045,
        bottomRatio: 0.155,
        cornerRadiusRatio: 0,
        paperColor: "#0A0908",
        captionColor: "#F0B67A",
        hasDropShadow: false,
        hasInnerShadow: false,
      },
    ] satisfies FrameStyleDefinition[]
  ).map((s) => Object.freeze(s))
);

export function getFrameStyleDef(id: FrameStyleId): FrameStyleDefinition {
  return FRAME_STYLES.find((s) => s.id === id) ?? FRAME_STYLES[0];
}

function fitCardInsidePane(pane: Rect, cardAspect: number): Rect {
  const paneAspect = pane.width / Math.max(1, pane.height);
  let width: number;
  let height: number;
  if (paneAspect > cardAspect) {
    height = pane.height;
    width = height * cardAspect;
  } else {
    width = pane.width;
    height = width / cardAspect;
  }
  return {
    x: pane.x + (pane.width - width) / 2,
    y: pane.y + (pane.height - height) / 2,
    width: Math.max(1, width),
    height: Math.max(1, height),
  };
}

function computeFilmSprockets(
  cardRect: Rect,
  bandHeight: number,
  gauge: "35mm" | "70mm"
): Rect[] {
  // Authentic Kodak Portra 400 / Eastman 70mm layout:
  // Text & DX barcodes sit on the OUTER edge; tall rounded sprockets sit INSIDE between text and photo
  const is70 = gauge === "70mm";
  const holeHeight = Math.max(2, bandHeight * (is70 ? 0.44 : 0.48));
  const holeWidth = Math.max(2, holeHeight * (is70 ? 0.72 : 0.66));
  const count = is70 ? 14 : 9;
  const sideInset = cardRect.width * 0.025;
  const usableW = Math.max(holeWidth * count, cardRect.width - sideInset * 2);
  const pitch = count > 1 ? (usableW - holeWidth) / (count - 1) : 0;
  const startX = cardRect.x + sideInset;
  // Sit in the lower half of the top rail (below "KODAK PORTRA 400") and upper half of bottom rail (above DX barcodes)
  const topY = cardRect.y + bandHeight * 0.40;
  const bottomY =
    cardRect.y + cardRect.height - bandHeight * 0.40 - holeHeight;

  const holes: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const hx = startX + i * pitch;
    holes.push({ x: hx, y: topY, width: holeWidth, height: holeHeight });
    holes.push({ x: hx, y: bottomY, width: holeWidth, height: holeHeight });
  }
  return holes;
}

export function computePaneFrameGeometry(
  pane: Rect,
  styleId: FrameStyleId,
  rotated = false,
  fullWidthSpan?: number
): PaneFrameGeometry {
  const def = getFrameStyleDef(styleId);

  if (styleId === "gallery") {
    return {
      styleId,
      cardRect: { ...pane },
      photoRect: { ...pane },
      chinRect: null,
      paperColor: def.paperColor,
      captionColor: def.captionColor,
      cornerRadiusPx: 0,
      hasDropShadow: false,
      hasInnerShadow: false,
      sprockets: [],
    };
  }

  const isFilmStrip = styleId === "film-35mm" || styleId === "film-70mm";

  let cardAspect: number | null =
    def.cardWidthMm && def.cardHeightMm
      ? def.cardWidthMm / def.cardHeightMm
      : null;
  if (cardAspect && rotated && !isFilmStrip) {
    cardAspect = 1 / cardAspect;
  }

  let cardRect: Rect;
  if (isFilmStrip && cardAspect) {
    // Film strips span full width (edge-to-edge of canvas when single pane, or full pane width)
    const targetW = fullWidthSpan && fullWidthSpan > 0 ? fullWidthSpan : pane.width;
    const targetX = fullWidthSpan && fullWidthSpan > 0 ? 0 : pane.x;
    const idealH = targetW / cardAspect;
    const clampedH = Math.min(pane.height, idealH);
    cardRect = {
      x: targetX,
      y: pane.y + (pane.height - clampedH) / 2,
      width: Math.max(1, targetW),
      height: Math.max(1, clampedH),
    };
  } else {
    cardRect = cardAspect
      ? fitCardInsidePane(pane, cardAspect)
      : { ...pane };
  }

  let photoRect: Rect;
  let chinRect: Rect | null;

  if (rotated && cardAspect) {
    // When rotated 90°, the wide bottom chin sits on the right side
    const padLeft = cardRect.width * def.topRatio;
    const padRight = cardRect.width * def.bottomRatio;
    const padVert = cardRect.height * def.sideRatio;
    const photoWidth = Math.max(1, cardRect.width - padLeft - padRight);
    const photoHeight = Math.max(1, cardRect.height - padVert * 2);
    photoRect = {
      x: cardRect.x + Math.min(padLeft, Math.max(0, cardRect.width - photoWidth)),
      y: cardRect.y + (cardRect.height - photoHeight) / 2,
      width: photoWidth,
      height: photoHeight,
    };
    const chinX = photoRect.x + photoRect.width;
    const chinWidth = Math.max(0, cardRect.x + cardRect.width - chinX);
    chinRect =
      chinWidth >= 4
        ? {
            x: chinX,
            y: cardRect.y + padVert,
            width: chinWidth,
            height: Math.max(1, cardRect.height - padVert * 2),
          }
        : null;
  } else {
    const padSide = cardRect.width * def.sideRatio;
    const padTop = cardRect.height * def.topRatio;
    const padBottom = cardRect.height * def.bottomRatio;
    const photoWidth = Math.max(1, cardRect.width - padSide * 2);
    const photoHeight = Math.max(1, cardRect.height - padTop - padBottom);
    photoRect = {
      x: cardRect.x + (cardRect.width - photoWidth) / 2,
      y: cardRect.y + Math.min(padTop, Math.max(0, cardRect.height - photoHeight)),
      width: photoWidth,
      height: photoHeight,
    };
    const chinY = photoRect.y + photoRect.height;
    const chinHeight = Math.max(0, cardRect.y + cardRect.height - chinY);
    chinRect =
      chinHeight >= 4
        ? {
            x: cardRect.x + padSide,
            y: chinY,
            width: Math.max(1, cardRect.width - padSide * 2),
            height: chinHeight,
          }
        : null;
  }

  const sprockets =
    styleId === "film-35mm"
      ? computeFilmSprockets(cardRect, cardRect.height * def.topRatio, "35mm")
      : styleId === "film-70mm"
        ? computeFilmSprockets(cardRect, cardRect.height * def.topRatio, "70mm")
        : [];

  return {
    styleId,
    cardRect,
    photoRect,
    chinRect,
    paperColor: def.paperColor,
    captionColor: def.captionColor,
    cornerRadiusPx: Math.max(0, cardRect.width * def.cornerRadiusRatio),
    hasDropShadow: def.hasDropShadow,
    hasInnerShadow: def.hasInnerShadow,
    sprockets,
  };
}
