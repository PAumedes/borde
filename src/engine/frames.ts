import type { FrameStyleId, PaneState, Rect } from "./types";

export type FrameFamily = "gallery" | "paper-card" | "film-strip";

export interface FilmPerforationProfile {
  readonly gauge: "35mm" | "70mm";
  readonly holesPerRail: number;
  readonly heightRatio: number;
  readonly widthToHeightRatio: number;
  readonly sideInsetRatio: number;
  readonly railOffsetRatio: number;
}

export interface FrameStyleDefinition {
  readonly id: FrameStyleId;
  readonly family: FrameFamily;
  readonly cardWidthMm: number | null;
  readonly cardHeightMm: number | null;
  readonly topRatio: number;
  readonly sideRatio: number;
  readonly bottomRatio: number;
  readonly cornerRadiusRatio: number;
  readonly paperColor: string;
  readonly hasDropShadow: boolean;
  readonly hasInnerShadow: boolean;
  readonly perforation?: FilmPerforationProfile;
}

export interface PaneFrameGeometry {
  styleId: FrameStyleId;
  family: FrameFamily;
  effectiveRotated: boolean;
  cardRect: Rect;
  photoRect: Rect;
  chinRect: Rect | null;
  paperColor: string;
  cornerRadiusPx: number;
  hasDropShadow: boolean;
  hasInnerShadow: boolean;
  sprockets: Rect[];
}

const MIN_SPROCKET_SIZE_PX = 2;
const MIN_CHIN_SIZE_PX = 4;

const PERFORATION_35MM: FilmPerforationProfile = Object.freeze({
  gauge: "35mm",
  holesPerRail: 9,
  heightRatio: 0.48,
  widthToHeightRatio: 0.66,
  sideInsetRatio: 0.025,
  railOffsetRatio: 0.4,
});

const PERFORATION_70MM: FilmPerforationProfile = Object.freeze({
  gauge: "70mm",
  holesPerRail: 14,
  heightRatio: 0.44,
  widthToHeightRatio: 0.72,
  sideInsetRatio: 0.025,
  railOffsetRatio: 0.4,
});

export const FRAME_STYLES: readonly FrameStyleDefinition[] = Object.freeze(
  (
    [
      {
        id: "gallery",
        family: "gallery",
        cardWidthMm: null,
        cardHeightMm: null,
        topRatio: 0,
        sideRatio: 0,
        bottomRatio: 0,
        cornerRadiusRatio: 0,
        paperColor: "transparent",
        hasDropShadow: false,
        hasInnerShadow: false,
      },
      {
        id: "polaroid-600",
        family: "paper-card",
        // Classic Polaroid 600: 88.9 × 107.9 mm card, 78.9 × 78.9 mm square image
        cardWidthMm: 88.9,
        cardHeightMm: 107.9,
        topRatio: 5.0 / 107.9,
        sideRatio: 5.0 / 88.9,
        bottomRatio: 24.0 / 107.9,
        cornerRadiusRatio: 0.012,
        paperColor: "#F7F5F0",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-mini",
        family: "paper-card",
        // Fujifilm Instax Mini: 54 × 86 mm card, 46 × 62 mm portrait image
        cardWidthMm: 54,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 4 / 54,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.026,
        paperColor: "#FAFAF8",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-square",
        family: "paper-card",
        // Fujifilm Instax Square: 72 × 86 mm card, 62 × 62 mm square image
        cardWidthMm: 72,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 5 / 72,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.02,
        paperColor: "#FAFAF8",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "instax-wide",
        family: "paper-card",
        // Fujifilm Instax Wide: 108 × 86 mm card, 99 × 62 mm panoramic image
        cardWidthMm: 108,
        cardHeightMm: 86,
        topRatio: 6 / 86,
        sideRatio: 4.5 / 108,
        bottomRatio: 18 / 86,
        cornerRadiusRatio: 0.015,
        paperColor: "#FAFAF8",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "diapo-ektachrome",
        family: "paper-card",
        // Classic 35mm Kodak Ektachrome cardboard slide mount: 50 × 50 mm square, 36 × 24 mm aperture
        cardWidthMm: 50,
        cardHeightMm: 50,
        topRatio: 13 / 50,
        sideRatio: 7 / 50,
        bottomRatio: 13 / 50,
        cornerRadiusRatio: 0.032,
        paperColor: "#ECE8DF",
        hasDropShadow: true,
        hasInnerShadow: true,
      },
      {
        id: "film-35mm",
        family: "film-strip",
        // Full-width continuous 35mm Kodak Portra 400 strip (35mm tall, 36×24mm 3:2 gate)
        cardWidthMm: 52,
        cardHeightMm: 35,
        topRatio: 0.165,
        sideRatio: 0.04,
        bottomRatio: 0.165,
        cornerRadiusRatio: 0,
        paperColor: "#0B0907",
        hasDropShadow: false,
        hasInnerShadow: false,
        perforation: PERFORATION_35MM,
      },
      {
        id: "film-70mm",
        family: "film-strip",
        // Full-width continuous 70mm cinema strip (panoramic 5-perf 65/70mm gate)
        cardWidthMm: 78,
        cardHeightMm: 40,
        topRatio: 0.155,
        sideRatio: 0.045,
        bottomRatio: 0.155,
        cornerRadiusRatio: 0,
        paperColor: "#0A0908",
        hasDropShadow: false,
        hasInnerShadow: false,
        perforation: PERFORATION_70MM,
      },
    ] satisfies FrameStyleDefinition[]
  ).map((s) => Object.freeze(s))
);

export function resolvePaneCaption(
  pane: PaneState | undefined,
  fallbackCaption: string
): string {
  return pane?.caption !== undefined ? pane.caption : fallbackCaption;
}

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

/**
 * Fits symmetric top & bottom film perforations strictly inside the rebate rails.
 * Shrinks holes if needed and omits perforations entirely when the rail is too small
 * to hold legible holes without overflowing the card or overlapping the photo gate.
 */
function fitPerforationRow(
  cardRect: Rect,
  photoRect: Rect,
  bandHeight: number,
  profile: FilmPerforationProfile
): Rect[] {
  const topRailAvailable = Math.max(0, photoRect.y - cardRect.y);
  const bottomRailAvailable = Math.max(
    0,
    cardRect.y + cardRect.height - (photoRect.y + photoRect.height)
  );
  const maxRail = Math.min(bandHeight, topRailAvailable, bottomRailAvailable);
  if (maxRail < MIN_SPROCKET_SIZE_PX * 1.5) return [];

  const sideInset = cardRect.width * profile.sideInsetRatio;
  const usableW = cardRect.width - sideInset * 2;
  if (usableW <= 0) return [];

  const count = profile.holesPerRail;
  const maxHoleWidthByRail = usableW / Math.max(1, count * 1.35);
  const idealHeight = maxRail * profile.heightRatio;
  const idealWidth = idealHeight * profile.widthToHeightRatio;

  const holeWidth = Math.min(idealWidth, maxHoleWidthByRail);
  const holeHeight = Math.min(
    holeWidth / profile.widthToHeightRatio,
    maxRail * (1 - profile.railOffsetRatio)
  );

  if (holeWidth < MIN_SPROCKET_SIZE_PX || holeHeight < MIN_SPROCKET_SIZE_PX) {
    return [];
  }

  const pitch = count > 1 ? (usableW - holeWidth) / (count - 1) : 0;
  const startX = cardRect.x + sideInset;
  const topY = Math.min(
    cardRect.y + maxRail * profile.railOffsetRatio,
    photoRect.y - holeHeight
  );
  const bottomY = Math.max(
    cardRect.y + cardRect.height - maxRail * profile.railOffsetRatio - holeHeight,
    photoRect.y + photoRect.height
  );

  if (
    topY < cardRect.y ||
    bottomY + holeHeight > cardRect.y + cardRect.height
  ) {
    return [];
  }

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

  if (def.family === "gallery") {
    return {
      styleId,
      family: def.family,
      effectiveRotated: false,
      cardRect: { ...pane },
      photoRect: { ...pane },
      chinRect: null,
      paperColor: def.paperColor,
      cornerRadiusPx: 0,
      hasDropShadow: false,
      hasInnerShadow: false,
      sprockets: [],
    };
  }

  const effectiveRotated = def.family === "paper-card" && rotated;

  let cardAspect: number | null =
    def.cardWidthMm && def.cardHeightMm
      ? def.cardWidthMm / def.cardHeightMm
      : null;
  if (cardAspect && effectiveRotated) {
    cardAspect = 1 / cardAspect;
  }

  let cardRect: Rect;
  if (def.family === "film-strip" && cardAspect) {
    // Film strips span full width (edge-to-edge of canvas when single pane, or full pane width)
    const targetW =
      fullWidthSpan && fullWidthSpan > 0 ? fullWidthSpan : pane.width;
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
    cardRect = cardAspect ? fitCardInsidePane(pane, cardAspect) : { ...pane };
  }

  let photoRect: Rect;
  let chinRect: Rect | null;

  if (effectiveRotated && cardAspect) {
    // When rotated 90°, the wide bottom chin sits on the right side
    const padLeft = cardRect.width * def.topRatio;
    const padRight = cardRect.width * def.bottomRatio;
    const padVert = cardRect.height * def.sideRatio;
    const photoWidth = Math.max(1, cardRect.width - padLeft - padRight);
    const photoHeight = Math.max(1, cardRect.height - padVert * 2);
    photoRect = {
      x:
        cardRect.x +
        Math.min(padLeft, Math.max(0, cardRect.width - photoWidth)),
      y: cardRect.y + (cardRect.height - photoHeight) / 2,
      width: photoWidth,
      height: photoHeight,
    };
    const chinX = photoRect.x + photoRect.width;
    const chinWidth = Math.max(0, cardRect.x + cardRect.width - chinX);
    chinRect =
      chinWidth >= MIN_CHIN_SIZE_PX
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
      y:
        cardRect.y +
        Math.min(padTop, Math.max(0, cardRect.height - photoHeight)),
      width: photoWidth,
      height: photoHeight,
    };
    const chinY = photoRect.y + photoRect.height;
    const chinHeight = Math.max(0, cardRect.y + cardRect.height - chinY);
    chinRect =
      chinHeight >= MIN_CHIN_SIZE_PX
        ? {
            x: cardRect.x + padSide,
            y: chinY,
            width: Math.max(1, cardRect.width - padSide * 2),
            height: chinHeight,
          }
        : null;
  }

  const sprockets = def.perforation
    ? fitPerforationRow(
        cardRect,
        photoRect,
        cardRect.height * def.topRatio,
        def.perforation
      )
    : [];

  return {
    styleId,
    family: def.family,
    effectiveRotated,
    cardRect,
    photoRect,
    chinRect,
    paperColor: def.paperColor,
    cornerRadiusPx: Math.max(0, cardRect.width * def.cornerRadiusRatio),
    hasDropShadow: def.hasDropShadow,
    hasInnerShadow: def.hasInnerShadow,
    sprockets,
  };
}
