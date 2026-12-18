import type { PaneFrameGeometry } from "./frames";
import {
  appendRoundedRectPath,
  appendRoundedRectSubpath,
  createOffscreenCanvas,
  createSeededRandom,
  paintTiledSurface,
  scaleRect,
} from "./canvasUtils";
import type { FrameStyleId, Rect } from "./types";

interface PaperCardProfile {
  readonly gradientStops: readonly [string, string, string];
  readonly fiberBaseRgb: readonly [number, number, number];
  readonly fiberAlpha: number;
  readonly borderStroke: string;
}

const PAPER_CARD_PROFILES: Record<string, PaperCardProfile> = {
  "polaroid-600": {
    gradientStops: ["#FAF8F3", "#F4F1E8", "#EAE5D8"],
    fiberBaseRgb: [238, 232, 220],
    fiberAlpha: 30,
    borderStroke: "rgba(35, 30, 24, 0.14)",
  },
  "diapo-ektachrome": {
    gradientStops: ["#F1EDE4", "#E9E4D8", "#DFD9CB"],
    fiberBaseRgb: [232, 226, 214],
    fiberAlpha: 42,
    borderStroke: "rgba(35, 30, 24, 0.14)",
  },
  default: {
    gradientStops: ["#FDFDFB", "#F9F9F6", "#F1F1EC"],
    fiberBaseRgb: [244, 244, 240],
    fiberAlpha: 18,
    borderStroke: "rgba(35, 30, 24, 0.14)",
  },
};

function getPaperCardProfile(styleId: FrameStyleId): PaperCardProfile {
  return PAPER_CARD_PROFILES[styleId] ?? PAPER_CARD_PROFILES.default;
}

function drawCurvedCardShadow(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  radius: number,
  renderScale: number
): void {
  // Subtle physical corner-curl shadow underneath card
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(card.x + card.width * 0.04, card.y + card.height - 2 * renderScale);
  ctx.quadraticCurveTo(
    card.x + card.width * 0.5,
    card.y + card.height + 5 * renderScale,
    card.x + card.width * 0.96,
    card.y + card.height - 2 * renderScale
  );
  ctx.lineTo(card.x + card.width * 0.94, card.y + card.height - 8 * renderScale);
  ctx.lineTo(card.x + card.width * 0.06, card.y + card.height - 8 * renderScale);
  ctx.closePath();
  ctx.shadowColor = "rgba(0, 0, 0, 0.24)";
  ctx.shadowBlur = 16 * renderScale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5 * renderScale;
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.fill();
  ctx.restore();

  // Single clean ambient contact shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.22)";
  ctx.shadowBlur = 18 * renderScale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 7 * renderScale;
  ctx.fillStyle = "#F5F5F2";
  appendRoundedRectPath(ctx, card.x, card.y, card.width, card.height, radius);
  ctx.fill();
  ctx.restore();
}

function drawPaperFiberTexture(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  radius: number,
  profile: PaperCardProfile
): void {
  const tileSize = 64;
  const texCanvas = createOffscreenCanvas(tileSize, tileSize);
  const tCtx = texCanvas?.getContext("2d");
  if (!texCanvas || !tCtx) return;

  const imgData = tCtx.createImageData(tileSize, tileSize);
  const data = imgData.data;
  const rand = createSeededRandom(3041);
  const [br, bg, bb] = profile.fiberBaseRgb;

  for (let i = 0; i < data.length; i += 4) {
    const v = (rand() - 0.5) * 20;
    data[i] = Math.max(0, Math.min(255, br + v));
    data[i + 1] = Math.max(0, Math.min(255, bg + v));
    data[i + 2] = Math.max(0, Math.min(255, bb + v * 0.9));
    data[i + 3] = profile.fiberAlpha;
  }
  tCtx.putImageData(imgData, 0, 0);

  ctx.save();
  appendRoundedRectPath(ctx, card.x, card.y, card.width, card.height, radius);
  ctx.clip();
  paintTiledSurface(ctx, texCanvas, card, tileSize, tileSize);
  ctx.restore();
}

function drawPolaroidPodRidge(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  radius: number,
  renderScale: number
): void {
  const ridgeY = card.y + card.height - Math.max(5, card.height * 0.032);
  ctx.save();
  appendRoundedRectPath(ctx, card.x, card.y, card.width, card.height, radius);
  ctx.clip();
  const podGrad = ctx.createLinearGradient(0, ridgeY - 3, 0, ridgeY + 5);
  podGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
  podGrad.addColorStop(0.5, "rgba(0, 0, 0, 0.035)");
  podGrad.addColorStop(1, "rgba(255, 255, 255, 0.25)");
  ctx.fillStyle = podGrad;
  ctx.fillRect(card.x, ridgeY - 3, card.width, 8 * renderScale);
  ctx.restore();
}

function drawDiapoCardboardImprints(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  photo: Rect,
  renderScale: number
): void {
  // Subtle cardboard mount embossing bevel around inner window
  const embossPad = Math.max(4, card.width * 0.032);
  ctx.save();
  ctx.strokeStyle = "rgba(90, 82, 70, 0.14)";
  ctx.lineWidth = Math.max(1, 1.1 * renderScale);
  appendRoundedRectPath(
    ctx,
    photo.x - embossPad,
    photo.y - embossPad,
    photo.width + embossPad * 2,
    photo.height + embossPad * 2,
    Math.max(2, 3 * renderScale)
  );
  ctx.stroke();

  if (typeof ctx.fillText === "function") {
    const topBandH = Math.max(0, photo.y - card.y);
    const labelSize = Math.max(7, Math.min(13 * renderScale, topBandH * 0.18));
    ctx.font = `700 ${Math.round(labelSize)}px "Inter", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(186, 46, 36, 0.85)";
    ctx.textAlign = "left";
    ctx.fillText(
      "KODAK EKTACHROME",
      photo.x,
      card.y + topBandH * 0.44
    );

    ctx.fillStyle = "rgba(70, 66, 62, 0.65)";
    ctx.font = `500 ${Math.round(labelSize * 0.86)}px "Inter", system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(
      "OCT 26",
      photo.x + photo.width,
      card.y + topBandH * 0.44
    );

    const botY = photo.y + photo.height + topBandH * 0.56;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(95, 89, 80, 0.55)";
    ctx.fillText(
      "TRANSPARENCY  ·  PROCESSED BY KODAK",
      card.x + card.width * 0.5,
      botY
    );
  }
  ctx.restore();
}

export function drawPaperCardBackdrop(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  showShadow: boolean,
  renderScale: number
): void {
  const card = scaleRect(geom.cardRect, renderScale);
  const photo = scaleRect(geom.photoRect, renderScale);
  const radius = geom.cornerRadiusPx * renderScale;
  const profile = getPaperCardProfile(geom.styleId);

  ctx.save();

  if (showShadow && geom.hasDropShadow) {
    drawCurvedCardShadow(ctx, card, radius, renderScale);
  }

  // Directional archival paper gradient
  const grad = ctx.createLinearGradient(
    card.x,
    card.y,
    card.x + card.width,
    card.y + card.height
  );
  grad.addColorStop(0, profile.gradientStops[0]);
  grad.addColorStop(0.55, profile.gradientStops[1]);
  grad.addColorStop(1, profile.gradientStops[2]);
  ctx.fillStyle = grad;
  appendRoundedRectPath(ctx, card.x, card.y, card.width, card.height, radius);
  ctx.fill();

  drawPaperFiberTexture(ctx, card, radius, profile);

  if (geom.styleId === "polaroid-600") {
    drawPolaroidPodRidge(ctx, card, radius, renderScale);
  } else if (geom.styleId === "diapo-ektachrome") {
    drawDiapoCardboardImprints(ctx, card, photo, renderScale);
  }

  // Crisp paper card border edge
  ctx.strokeStyle = profile.borderStroke;
  ctx.lineWidth = Math.max(1, 1.15 * renderScale);
  appendRoundedRectPath(ctx, card.x, card.y, card.width, card.height, radius);
  ctx.stroke();

  // Inner dark recessed photo backing well
  ctx.fillStyle = "#121212";
  ctx.fillRect(photo.x, photo.y, photo.width, photo.height);

  ctx.restore();
}

interface RecessEdgeSpec {
  readonly rect: (p: Rect, depth: number) => Rect;
  readonly gradientPoints: (p: Rect, depth: number) => [number, number, number, number];
  readonly stops: readonly [number, string][];
}

const APERTURE_RECESS_EDGES: readonly RecessEdgeSpec[] = [
  {
    // Top overhang cast shadow
    rect: (p, d) => ({ x: p.x, y: p.y, width: p.width, height: d }),
    gradientPoints: (p, d) => [p.x, p.y, p.x, p.y + d],
    stops: [
      [0, "rgba(0, 0, 0, 0.52)"],
      [0.28, "rgba(0, 0, 0, 0.22)"],
      [0.65, "rgba(0, 0, 0, 0.06)"],
      [1, "rgba(0, 0, 0, 0)"],
    ],
  },
  {
    // Left overhang cast shadow
    rect: (p, d) => ({ x: p.x, y: p.y, width: d * 0.85, height: p.height }),
    gradientPoints: (p, d) => [p.x, p.y, p.x + d * 0.85, p.y],
    stops: [
      [0, "rgba(0, 0, 0, 0.44)"],
      [0.3, "rgba(0, 0, 0, 0.16)"],
      [1, "rgba(0, 0, 0, 0)"],
    ],
  },
  {
    // Bottom recessed crevice shadow
    rect: (p, d) => ({
      x: p.x,
      y: p.y + p.height - d * 0.55,
      width: p.width,
      height: d * 0.55,
    }),
    gradientPoints: (p, d) => [
      p.x,
      p.y + p.height,
      p.x,
      p.y + p.height - d * 0.55,
    ],
    stops: [
      [0, "rgba(0, 0, 0, 0.28)"],
      [0.45, "rgba(0, 0, 0, 0.07)"],
      [1, "rgba(0, 0, 0, 0)"],
    ],
  },
  {
    // Right recessed crevice shadow
    rect: (p, d) => ({
      x: p.x + p.width - d * 0.55,
      y: p.y,
      width: d * 0.55,
      height: p.height,
    }),
    gradientPoints: (p, d) => [
      p.x + p.width,
      p.y,
      p.x + p.width - d * 0.55,
      p.y,
    ],
    stops: [
      [0, "rgba(0, 0, 0, 0.24)"],
      [0.45, "rgba(0, 0, 0, 0.06)"],
      [1, "rgba(0, 0, 0, 0)"],
    ],
  },
];

function drawDetachedApertureRecess(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  photo: Rect,
  renderScale: number
): void {
  const isDiapo = geom.styleId === "diapo-ektachrome";
  const isPolaroid = geom.styleId === "polaroid-600";
  const overDepth = Math.max(
    isDiapo ? 8 : 6,
    Math.min(20 * renderScale, photo.width * (isDiapo ? 0.036 : 0.028))
  );
  const innerCorner = Math.max(
    1.5,
    Math.min(4.5 * renderScale, photo.width * (isDiapo ? 0.012 : 0.008))
  );

  ctx.save();
  ctx.beginPath();
  ctx.rect(photo.x, photo.y, photo.width, photo.height);
  ctx.clip();

  // Four-edge overhang & crevice shadows
  for (const edge of APERTURE_RECESS_EDGES) {
    const [x0, y0, x1, y1] = edge.gradientPoints(photo, overDepth);
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [stop, color] of edge.stops) {
      g.addColorStop(stop, color);
    }
    const r = edge.rect(photo, overDepth);
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.width, r.height);
  }

  // Die-cut white card corner mask so photo sits physically under rounded cutout
  ctx.fillStyle = geom.paperColor;
  ctx.beginPath();
  ctx.rect(photo.x - 1, photo.y - 1, photo.width + 2, photo.height + 2);
  appendRoundedRectSubpath(
    ctx,
    photo.x,
    photo.y,
    photo.width,
    photo.height,
    innerCorner
  );
  ctx.fill("evenodd");

  // Glossy instant-emulsion sheen
  if (!isDiapo) {
    const sheen = ctx.createLinearGradient(
      photo.x,
      photo.y,
      photo.x + photo.width * 0.85,
      photo.y + photo.height * 0.55
    );
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.09)");
    sheen.addColorStop(0.28, "rgba(255, 255, 255, 0.025)");
    sheen.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0.03)");
    ctx.fillStyle = sheen;
    ctx.fillRect(photo.x, photo.y, photo.width, photo.height);
  }
  ctx.restore();

  // Outer cut-paper thickness lip around the detached aperture edge
  ctx.save();
  ctx.strokeStyle = isPolaroid
    ? "rgba(255, 253, 248, 0.92)"
    : "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = Math.max(1.2, 1.8 * renderScale);
  appendRoundedRectPath(
    ctx,
    photo.x - 0.6 * renderScale,
    photo.y - 0.6 * renderScale,
    photo.width + 1.2 * renderScale,
    photo.height + 1.2 * renderScale,
    innerCorner + 0.5
  );
  ctx.stroke();

  // Crisp inner hairline along the bottom/right cut bevel
  ctx.strokeStyle = "rgba(0, 0, 0, 0.18)";
  ctx.lineWidth = Math.max(0.7, 0.85 * renderScale);
  appendRoundedRectPath(
    ctx,
    photo.x,
    photo.y,
    photo.width,
    photo.height,
    innerCorner
  );
  ctx.stroke();
  ctx.restore();
}

function drawArchivalStampCaption(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  caption: string,
  renderScale: number
): void {
  const trimmed = caption.trim();
  if (!trimmed || !geom.chinRect || typeof ctx.fillText !== "function") return;

  const chin = scaleRect(geom.chinRect, renderScale);
  const axisSpan = geom.effectiveRotated ? chin.width : chin.height;
  const fontSize = Math.max(
    9,
    Math.min(Math.round(16 * renderScale), Math.round(axisSpan * 0.18))
  );
  const stamped = trimmed.toUpperCase();
  const tracking = Math.max(1.2, fontSize * 0.15);

  ctx.save();
  ctx.translate(chin.x + chin.width / 2, chin.y + chin.height / 2);
  if (geom.effectiveRotated) {
    ctx.rotate(-Math.PI / 2);
  } else {
    ctx.rotate(-0.005);
  }

  ctx.globalCompositeOperation = "multiply";
  ctx.font = `500 ${fontSize}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const maxWidth =
    (geom.effectiveRotated ? chin.height : chin.width) * 0.86;
  const chars = Array.from(stamped);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((a, b) => a + b, 0) +
    Math.max(0, chars.length - 1) * tracking;
  const fitScale = totalWidth > maxWidth ? maxWidth / totalWidth : 1;

  if (fitScale < 1) {
    ctx.scale(fitScale, fitScale);
  }

  const rand = createSeededRandom(5209 + stamped.length * 41);
  let cursorX = -totalWidth / 2;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = widths[i];
    const dy = (rand() - 0.5) * 0.45 * renderScale;
    const inkAlpha = 0.54 + rand() * 0.14;
    ctx.fillStyle = `rgba(38, 36, 33, ${inkAlpha.toFixed(2)})`;
    ctx.fillText(ch, cursorX, dy);
    cursorX += w + tracking;
  }
  ctx.restore();
}

export function drawPaperCardOverlay(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  caption: string,
  renderScale: number
): void {
  const photo = scaleRect(geom.photoRect, renderScale);
  if (geom.hasInnerShadow) {
    drawDetachedApertureRecess(ctx, geom, photo, renderScale);
  }
  drawArchivalStampCaption(ctx, geom, caption, renderScale);
}
