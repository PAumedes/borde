import type { PaneFrameGeometry } from "./frames";
import {
  appendRoundedRectPath,
  createOffscreenCanvas,
  createSeededRandom,
  paintTiledSurface,
  scaleRect,
} from "./canvasUtils";
import type { Rect } from "./types";

const FILM_REBATE_TEXTURE_INTENSITY = 0.45;
const FILM_TEX_SIZE = 72;
const FILM_TEX_SEED = 9187;

const PORTRA_TOP_LABELS_35MM = [
  "KODAK PORTRA 400",
  "13",
  "13A",
  "KODAK PORTRA 400",
  "14",
] as const;

const EASTMAN_TOP_LABELS_70MM = [
  "EASTMAN 70MM",
  "5219 500T",
  "08",
  "08A",
  "EASTMAN 70MM",
] as const;

function drawFilmBaseGradient(
  ctx: CanvasRenderingContext2D,
  cardW: number,
  cardH: number,
  pad: number
): void {
  const baseGrad = ctx.createLinearGradient(pad, pad, pad, pad + cardH);
  baseGrad.addColorStop(0, "#0A0806");
  baseGrad.addColorStop(0.5, "#110E0B");
  baseGrad.addColorStop(1, "#090705");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(pad, pad, cardW, cardH);
}

function drawFilmRebateTexture(
  ctx: CanvasRenderingContext2D,
  cardW: number,
  cardH: number,
  pad: number
): void {
  const texCanvas = createOffscreenCanvas(FILM_TEX_SIZE, FILM_TEX_SIZE);
  const tCtx = texCanvas?.getContext("2d");
  if (!texCanvas || !tCtx) return;

  const imgData = tCtx.createImageData(FILM_TEX_SIZE, FILM_TEX_SIZE);
  const data = imgData.data;
  const rand = createSeededRandom(FILM_TEX_SEED);
  const amp = 6 + FILM_REBATE_TEXTURE_INTENSITY * 12;

  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * amp;
    data[i] = Math.max(0, Math.min(255, 22 + n));
    data[i + 1] = Math.max(0, Math.min(255, 17 + n * 0.85));
    data[i + 2] = Math.max(0, Math.min(255, 13 + n * 0.7));
    data[i + 3] = 48;
  }
  tCtx.putImageData(imgData, 0, 0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, cardW, cardH);
  ctx.clip();
  paintTiledSurface(
    ctx,
    texCanvas,
    { x: pad, y: pad, width: cardW, height: cardH },
    FILM_TEX_SIZE,
    FILM_TEX_SIZE
  );
  ctx.restore();
}

function drawFilm70mmSoundStripes(
  ctx: CanvasRenderingContext2D,
  cardW: number,
  cardH: number,
  pad: number,
  renderScale: number
): void {
  ctx.fillStyle = "rgba(86, 52, 26, 0.42)";
  const stripeH = Math.max(1.5, 2.2 * renderScale);
  ctx.fillRect(pad, pad + stripeH * 0.8, cardW, stripeH);
  ctx.fillRect(pad, pad + cardH - stripeH * 1.8, cardW, stripeH);
}

function drawFilmGateFrame(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  photo: Rect,
  pad: number,
  renderScale: number
): void {
  const px = pad + (photo.x - card.x);
  const py = pad + (photo.y - card.y);

  // Subtle darkroom inter-frame vertical divider lines
  ctx.strokeStyle = "rgba(255, 210, 155, 0.08)";
  ctx.lineWidth = Math.max(1, renderScale * 0.9);
  const sideGap = Math.max(4, px - pad);
  if (sideGap > 6) {
    ctx.beginPath();
    ctx.moveTo(pad + sideGap * 0.35, py);
    ctx.lineTo(pad + sideGap * 0.35, py + photo.height);
    ctx.moveTo(pad + card.width - sideGap * 0.35, py);
    ctx.lineTo(pad + card.width - sideGap * 0.35, py + photo.height);
    ctx.stroke();
  }

  // Organic feathered darkroom negative-carrier film gate
  const gatePad = Math.max(2, Math.round(3.5 * renderScale));
  ctx.fillStyle = "#040302";
  ctx.fillRect(
    px - gatePad,
    py - gatePad,
    photo.width + gatePad * 2,
    photo.height + gatePad * 2
  );
  ctx.strokeStyle = "rgba(255, 198, 130, 0.09)";
  ctx.lineWidth = Math.max(0.8, 0.9 * renderScale);
  ctx.strokeRect(
    px - gatePad * 0.5,
    py - gatePad * 0.5,
    photo.width + gatePad,
    photo.height + gatePad
  );
}

function drawFilmPerforations(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  sprockets: Rect[],
  pad: number,
  renderScale: number
): void {
  if (sprockets.length === 0) return;

  const localHoles = sprockets.map((h) => {
    const sh = scaleRect(h, renderScale);
    return {
      x: pad + (sh.x - card.x),
      y: pad + (sh.y - card.y),
      width: sh.width,
      height: sh.height,
      radius: Math.min(sh.width, sh.height) * 0.28,
    };
  });

  // Punch true transparent sprocket holes through the film strip
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";
  for (const h of localHoles) {
    appendRoundedRectPath(ctx, h.x, h.y, h.width, h.height, h.radius);
    ctx.fill();
  }
  ctx.restore();

  // Subtle amber celluloid cut-edge bevel around each sprocket
  ctx.save();
  ctx.strokeStyle = "rgba(218, 152, 82, 0.28)";
  ctx.lineWidth = Math.max(0.75, 0.9 * renderScale);
  for (const h of localHoles) {
    appendRoundedRectPath(ctx, h.x, h.y, h.width, h.height, h.radius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFilmEdgeMarkings(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  photo: Rect,
  is70: boolean,
  paneIndex: number,
  pad: number,
  renderScale: number
): void {
  if (typeof ctx.fillText !== "function") return;

  const topBandH = Math.max(0, photo.y - card.y);
  const bottomBandH = Math.max(
    0,
    card.y + card.height - (photo.y + photo.height)
  );
  const markSize = Math.max(
    7,
    Math.min(12.5 * renderScale, topBandH * 0.23)
  );
  if (topBandH < markSize * 2 || bottomBandH < markSize || card.width < markSize * 24) return;

  ctx.save();
  ctx.font = `600 ${Math.round(markSize)}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(244, 184, 114, 0.88)";
  ctx.shadowColor = "rgba(232, 134, 48, 0.42)";
  ctx.shadowBlur = 2.5 * renderScale;

  // Top edge imprint above top sprocket row
  const topTextY = pad + topBandH * 0.21;
  const topLabels = is70 ? EASTMAN_TOP_LABELS_70MM : PORTRA_TOP_LABELS_35MM;
  for (let i = 0; i < topLabels.length; i++) {
    const frac = (i + 0.5) / topLabels.length;
    ctx.textAlign = "center";
    ctx.fillText(topLabels[i], pad + card.width * frac, topTextY);
  }

  // Bottom edge DX optical barcode blocks + frame counter below bottom sprockets
  const bottomBarY = pad + card.height - bottomBandH * 0.27;
  const blockH = Math.max(2.5, bottomBandH * 0.12);
  const frameNum = 13 + paneIndex;
  const barcodeCount = is70 ? 22 : 16;
  const bRand = createSeededRandom(4409 + paneIndex * 97);

  ctx.fillStyle = "rgba(242, 178, 108, 0.72)";
  const barZoneW = card.width * 0.62;
  const barStartX = pad + card.width * 0.04;
  const toothW = barZoneW / (barcodeCount * 2.4);

  for (let b = 0; b < barcodeCount; b++) {
    const bx = barStartX + b * toothW * 2.4;
    const isWide = bRand() > 0.45;
    const w = isWide ? toothW * 1.65 : toothW * 0.8;
    const h = b % 3 === 0 ? blockH * 1.25 : blockH;
    ctx.fillRect(bx, bottomBarY - h * 0.5, w, h);
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(244, 184, 114, 0.9)";
  ctx.fillText(
    `${frameNum}A  ▸`,
    pad + card.width * 0.955,
    bottomBarY + 0.5 * renderScale
  );
  ctx.restore();
}

export function drawFilmStripBackdrop(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  paneIndex: number,
  renderScale: number
): void {
  const card = scaleRect(geom.cardRect, renderScale);
  const photo = scaleRect(geom.photoRect, renderScale);
  const is70 = geom.styleId === "film-70mm";

  const pad = Math.ceil(4 * renderScale);
  const offW = Math.max(1, Math.ceil(card.width + pad * 2));
  const offH = Math.max(1, Math.ceil(card.height + pad * 2));
  const off = createOffscreenCanvas(offW, offH);
  const oCtx = off?.getContext("2d");

  if (!off || !oCtx) {
    ctx.save();
    ctx.fillStyle = "#0B0907";
    ctx.fillRect(card.x, card.y, card.width, card.height);
    ctx.restore();
    return;
  }

  oCtx.save();
  oCtx.beginPath();
  oCtx.rect(pad, pad, card.width, card.height);
  oCtx.clip();
  drawFilmBaseGradient(oCtx, card.width, card.height, pad);
  drawFilmRebateTexture(oCtx, card.width, card.height, pad);
  if (is70) {
    drawFilm70mmSoundStripes(oCtx, card.width, card.height, pad, renderScale);
  }
  drawFilmGateFrame(oCtx, card, photo, pad, renderScale);
  drawFilmPerforations(oCtx, card, geom.sprockets, pad, renderScale);
  drawFilmEdgeMarkings(oCtx, card, photo, is70, paneIndex, pad, renderScale);
  oCtx.restore();

  // Composite flat punched film strip cleanly onto main canvas (no floating card shadow)
  ctx.save();
  ctx.drawImage(off, card.x - pad, card.y - pad);
  ctx.restore();
  off.width = off.height = 1;
}
