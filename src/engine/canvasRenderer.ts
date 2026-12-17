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

/**
 * Generates a subtle tactile paper fiber tile (deterministic) for Polaroid/Instax cards.
 */
function createPaperTextureTile(seed: number): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext("2d");
  if (!tctx) return tile;
  const img = tctx.createImageData(160, 160);
  const d = img.data;
  const rand = mulberry32(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() + rand() - 1) * 18;
    const v = clampByte(128 + n);
    d[i] = clampByte(v + 3);
    d[i + 1] = clampByte(v + 1);
    d[i + 2] = clampByte(v - 3);
    d[i + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  return tile;
}

/**
 * Renders a realistic flatbed-scanned 35mm or 70mm cinema film strip with
 * organic rebate grain, delicate punched-out KS-1870 sprockets, DX optical
 * barcode ticks, and glowing amber-gold Kodak/Eastman edge markings.
 */
function drawFilmStripBackdrop(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  showShadow: boolean,
  patina: number,
  paneIndex: number,
  renderScale: number
) {
  const is70 = geom.styleId === "film-70mm";
  const card = scaleRect(geom.cardRect, renderScale);
  const pad = Math.ceil(24 * renderScale);
  const offW = Math.max(1, Math.ceil(card.width + pad * 2));
  const offH = Math.max(1, Math.ceil(card.height + pad * 2));
  const off = document.createElement("canvas");
  off.width = offW;
  off.height = offH;
  const octx = off.getContext("2d");
  if (!octx) return;

  const localCard: Rect = {
    x: pad,
    y: pad,
    width: card.width,
    height: card.height,
  };

  // Rich warm-brown/charcoal scanned celluloid base (subtle orange-mask tint)
  const baseGrad = octx.createLinearGradient(
    localCard.x,
    localCard.y,
    localCard.x,
    localCard.y + localCard.height
  );
  baseGrad.addColorStop(0, "#1A1410");
  baseGrad.addColorStop(0.12, "#0E0B09");
  baseGrad.addColorStop(0.5, "#0B0908");
  baseGrad.addColorStop(0.88, "#0F0C0A");
  baseGrad.addColorStop(1, "#1B1511");
  traceRoundedRect(octx, localCard, Math.max(1, 1.5 * renderScale));
  octx.fillStyle = baseGrad;
  octx.fill();

  // Subtle tactile emulsion grain across the dark rebate so it never looks like flat vector black
  const p = Math.max(0.15, Math.min(1, patina / 100));
  const rebateTile = createPaperTextureTile(919 + paneIndex * 53);
  octx.save();
  traceRoundedRect(octx, localCard, Math.max(1, 1.5 * renderScale));
  octx.clip();
  octx.globalCompositeOperation = "soft-light";
  octx.globalAlpha = 0.25 + p * 0.35;
  const step = Math.max(80, Math.round(160 * renderScale));
  for (let ty = localCard.y; ty < localCard.y + localCard.height; ty += step) {
    for (let tx = localCard.x; tx < localCard.x + localCard.width; tx += step) {
      octx.drawImage(rebateTile, tx, ty, step, step);
    }
  }
  octx.globalCompositeOperation = "source-over";
  octx.globalAlpha = 1;

  // Faint warm anti-halation edge sheen along top & bottom rails
  const halation = octx.createLinearGradient(
    localCard.x,
    localCard.y,
    localCard.x + localCard.width,
    localCard.y + localCard.height
  );
  halation.addColorStop(0, "rgba(218, 134, 58, 0.06)");
  halation.addColorStop(0.5, "rgba(0, 0, 0, 0)");
  halation.addColorStop(1, "rgba(196, 118, 48, 0.05)");
  octx.fillStyle = halation;
  octx.fillRect(localCard.x, localCard.y, localCard.width, localCard.height);

  // Subtle vertical inter-frame edge lines on left & right showing adjacent film frames
  octx.strokeStyle = "rgba(255, 224, 188, 0.055)";
  octx.lineWidth = Math.max(1, renderScale);
  const sideGap = localCard.width * 0.018;
  octx.beginPath();
  octx.moveTo(localCard.x + sideGap, localCard.y);
  octx.lineTo(localCard.x + sideGap, localCard.y + localCard.height);
  octx.moveTo(localCard.x + localCard.width - sideGap, localCard.y);
  octx.lineTo(localCard.x + localCard.width - sideGap, localCard.y + localCard.height);
  octx.stroke();

  // 70mm cinema magnetic sound-stripe / optical timecode track along outer top & bottom edges
  if (is70) {
    const stripeH = Math.max(1.5, 2.5 * renderScale);
    octx.fillStyle = "rgba(138, 76, 36, 0.28)";
    octx.fillRect(localCard.x, localCard.y + stripeH, localCard.width, stripeH);
    octx.fillRect(
      localCard.x,
      localCard.y + localCard.height - stripeH * 2,
      localCard.width,
      stripeH
    );
  }
  octx.restore();

  // Punch TRUE transparent KS-1870 sprocket perforations so canvas background shines through
  octx.save();
  octx.globalCompositeOperation = "destination-out";
  for (const hole of geom.sprockets) {
    const sh = scaleRect(hole, renderScale);
    const localHole: Rect = {
      x: sh.x - card.x + pad,
      y: sh.y - card.y + pad,
      width: sh.width,
      height: sh.height,
    };
    traceRoundedRect(octx, localHole, Math.max(1.2, localHole.width * 0.26));
    octx.fillStyle = "#000000";
    octx.fill();
  }
  octx.restore();

  // Subtle warm amber-gold film-base outline around each sprocket hole (matches real Portra 400 scans)
  octx.save();
  octx.strokeStyle = "rgba(198, 136, 70, 0.52)";
  octx.lineWidth = Math.max(0.9, 1.35 * renderScale);
  for (const hole of geom.sprockets) {
    const sh = scaleRect(hole, renderScale);
    const localHole: Rect = {
      x: sh.x - card.x + pad,
      y: sh.y - card.y + pad,
      width: sh.width,
      height: sh.height,
    };
    traceRoundedRect(octx, localHole, Math.max(1.8, localHole.width * 0.28));
    octx.stroke();
  }
  octx.restore();

  // Authentic real-scan layout: edge text sits OUTSIDE the sprockets (top outer rail & bottom outer rail)
  const photo = scaleRect(geom.photoRect, renderScale);
  const topBandH = Math.max(10, photo.y - card.y);
  const markSize = Math.max(7, Math.round(topBandH * 0.22));
  if (typeof octx.fillText === "function" && markSize >= 6) {
    octx.save();
    octx.fillStyle = "rgba(242, 186, 128, 0.90)";
    octx.shadowColor = "rgba(232, 148, 62, 0.55)";
    octx.shadowBlur = Math.max(2, 3.5 * renderScale);
    octx.font = `600 ${markSize}px "Inter", ui-sans-serif, system-ui, sans-serif`;
    octx.textBaseline = "middle";

    const frameNum = (is70 ? 18 : 14) + paneIndex;
    // Top text sits in the outer 22% band ABOVE the sprocket holes
    const topTextY = localCard.y + topBandH * 0.21;
    // Bottom text & bold DX barcode blocks sit in the outer 22% band BELOW the sprocket holes
    const bottomTextY = localCard.y + localCard.height - topBandH * 0.19;

    octx.textAlign = "left";
    octx.fillText(
      is70 ? `${frameNum - 1}` : `${frameNum - 1}`,
      localCard.x + localCard.width * 0.02,
      topTextY
    );
    octx.fillText(
      is70 ? "EASTMAN  70MM  5219 500T" : "KODAK  PORTRA 400",
      localCard.x + localCard.width * 0.14,
      topTextY
    );
    octx.fillText(
      `${frameNum}`,
      localCard.x + localCard.width * 0.59,
      topTextY
    );
    octx.fillText(
      is70 ? "EASTMAN  70MM  5219" : "KODAK  PORTRA 400",
      localCard.x + localCard.width * 0.72,
      topTextY
    );

    // Bottom rail: bold toothed Kodak DX optical barcode comb blocks + "13A ──▶" + frame number
    const drawDxComb = (startX: number, combW: number) => {
      const combH = Math.max(4, topBandH * 0.26);
      const combY = localCard.y + localCard.height - combH - Math.max(1, 2 * renderScale);
      const teeth = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1];
      const toothW = combW / teeth.length;
      octx.fillStyle = "rgba(244, 198, 150, 0.88)";
      // Solid top bar of DX comb
      octx.fillRect(startX, combY, combW, combH * 0.34);
      for (let t = 0; t < teeth.length; t++) {
        if (teeth[t]) {
          octx.fillRect(startX + t * toothW, combY, toothW * 0.72, combH);
        } else {
          octx.fillRect(startX + t * toothW, combY, toothW * 0.55, combH * 0.58);
        }
      }
    };

    drawDxComb(localCard.x + localCard.width * 0.04, localCard.width * 0.19);
    octx.fillStyle = "rgba(242, 186, 128, 0.90)";
    octx.fillText(
      `${frameNum - 1}A  →`,
      localCard.x + localCard.width * 0.26,
      bottomTextY
    );
    drawDxComb(localCard.x + localCard.width * 0.36, localCard.width * 0.19);
    octx.fillStyle = "rgba(242, 186, 128, 0.90)";
    octx.fillText(
      `${frameNum}`,
      localCard.x + localCard.width * 0.59,
      bottomTextY
    );
    drawDxComb(localCard.x + localCard.width * 0.65, localCard.width * 0.19);
    octx.fillStyle = "rgba(242, 186, 128, 0.90)";
    octx.fillText(
      `${frameNum}A  →`,
      localCard.x + localCard.width * 0.87,
      bottomTextY
    );
    octx.restore();
  }

  // Composite punched film strip onto main canvas with soft studio shadow
  if (typeof ctx.save === "function") ctx.save();
  if (showShadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = Math.max(8, 22 * renderScale);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, 8 * renderScale);
  }
  ctx.drawImage(off, card.x - pad, card.y - pad);
  if (typeof ctx.restore === "function") ctx.restore();
}

function drawInstantFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  showShadow: boolean,
  patina: number,
  paneIndex: number,
  renderScale: number
) {
  if (geom.styleId === "gallery") return;
  if (geom.styleId === "film-35mm" || geom.styleId === "film-70mm") {
    drawFilmStripBackdrop(ctx, geom, showShadow, patina, paneIndex, renderScale);
    return;
  }

  const card = scaleRect(geom.cardRect, renderScale);
  const radius = geom.cornerRadiusPx * renderScale;
  const isPolaroid = geom.styleId === "polaroid-600";

  if (typeof ctx.save === "function") ctx.save();

  // Realistic curved corner-curl table shadow (strictly inset inside card bounds so ONLY the soft blur peeks out,
  // arching slightly upward at center bottom so corners feel naturally lifted off the table — zero double-line edge)
  if (showShadow && geom.hasDropShadow) {
    ctx.save();
    const inset = Math.max(2, 5 * renderScale);
    const arch = Math.max(4, 12 * renderScale);
    ctx.shadowColor = "rgba(18, 15, 12, 0.26)";
    ctx.shadowBlur = Math.max(14, 34 * renderScale);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(5, 12 * renderScale);
    ctx.beginPath();
    ctx.moveTo(card.x + inset, card.y + inset);
    ctx.lineTo(card.x + card.width - inset, card.y + inset);
    ctx.lineTo(card.x + card.width - inset * 0.6, card.y + card.height - inset * 0.5);
    ctx.quadraticCurveTo(
      card.x + card.width * 0.5,
      card.y + card.height - inset - arch,
      card.x + inset * 0.6,
      card.y + card.height - inset * 0.5
    );
    ctx.closePath();
    ctx.fillStyle = geom.paperColor;
    ctx.fill();
    ctx.restore();
  }

  // Directional archival paper gradient (subtle studio raking light across laminated border)
  traceRoundedRect(ctx, card, radius);
  const isDiapo = geom.styleId === "diapo-ektachrome";
  const paperGrad = ctx.createLinearGradient(
    card.x,
    card.y,
    card.x + card.width * 0.85,
    card.y + card.height
  );
  if (isDiapo) {
    paperGrad.addColorStop(0, "#F1EDE4");
    paperGrad.addColorStop(0.55, "#EAE5DA");
    paperGrad.addColorStop(1, "#DED8CA");
  } else if (isPolaroid) {
    paperGrad.addColorStop(0, "#FBF9F4");
    paperGrad.addColorStop(0.55, "#F6F3EC");
    paperGrad.addColorStop(1, "#ECE7DC");
  } else {
    paperGrad.addColorStop(0, "#FDFDFC");
    paperGrad.addColorStop(0.6, "#F9F9F6");
    paperGrad.addColorStop(1, "#F2F1EC");
  }
  ctx.fillStyle = paperGrad;
  ctx.fill();

  // Clip inside card for subtle natural paper fiber & Polaroid chemical-pod embossing
  if (typeof ctx.clip === "function") {
    ctx.save();
    traceRoundedRect(ctx, card, radius);
    ctx.clip();

    const tile = createPaperTextureTile(701 + paneIndex * 97);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = isDiapo ? 0.36 : isPolaroid ? 0.24 : 0.14;
    const step = Math.max(80, Math.round(160 * renderScale));
    for (let ty = card.y; ty < card.y + card.height; ty += step) {
      for (let tx = card.x; tx < card.x + card.width; tx += step) {
        ctx.drawImage(tile, tx, ty, step, step);
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;

    // Subtle raking studio sheen across the laminated white border (simulates slight card curvature)
    const curlSheen = ctx.createLinearGradient(
      card.x,
      card.y,
      card.x + card.width,
      card.y + card.height * 0.45
    );
    curlSheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    curlSheen.addColorStop(0.35, "rgba(255, 255, 255, 0)");
    curlSheen.addColorStop(0.75, "rgba(0, 0, 0, 0.02)");
    curlSheen.addColorStop(1, "rgba(255, 255, 255, 0.08)");
    ctx.fillStyle = curlSheen;
    ctx.fillRect(card.x, card.y, card.width, card.height);

    // Authentic Kodak Ektachrome cardboard slide mount embossing & imprint
    if (isDiapo && typeof ctx.fillText === "function") {
      const topH = Math.max(14, (geom.photoRect.y - geom.cardRect.y) * renderScale);
      const imprintSize = Math.max(7, Math.round(topH * 0.145));
      ctx.save();
      // Subtle embossed cardboard window frame groove
      const photoScaled = scaleRect(geom.photoRect, renderScale);
      const groovePad = Math.max(4, 10 * renderScale);
      traceRoundedRect(
        ctx,
        {
          x: photoScaled.x - groovePad,
          y: photoScaled.y - groovePad,
          width: photoScaled.width + groovePad * 2,
          height: photoScaled.height + groovePad * 2,
        },
        Math.max(4, 9 * renderScale)
      );
      ctx.strokeStyle = "rgba(85, 76, 62, 0.14)";
      ctx.lineWidth = Math.max(1, 1.5 * renderScale);
      ctx.stroke();

      // Classic Kodak Ektachrome crimson stamp on top mount margin
      ctx.font = `600 ${imprintSize}px "Inter", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(176, 54, 44, 0.78)";
      ctx.fillText(
        "KODAK EKTACHROME",
        card.x + card.width * 0.08,
        card.y + topH * 0.36
      );

      // Subtle lab date & slide number stamp on top-right
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(72, 68, 64, 0.45)";
      ctx.font = `500 ${Math.max(6, Math.round(imprintSize * 0.85))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillText(
        `OCT 26  ·  ${String(paneIndex + 1).padStart(2, "0")}`,
        card.x + card.width * 0.92,
        card.y + topH * 0.36
      );

      // Bottom mount subtle lab imprint (sits low so handwritten marker caption still has room)
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(72, 68, 64, 0.42)";
      ctx.font = `500 ${Math.max(6, Math.round(imprintSize * 0.78))}px "Inter", sans-serif`;
      ctx.fillText(
        "TRANSPARENCY  ·  PROCESSED BY KODAK",
        card.x + card.width / 2,
        card.y + card.height - topH * 0.22
      );
      ctx.restore();
    }
    ctx.restore();
  }

  // Delicate physical card outer edge (single subtle warm highlight/rim, never a heavy double gray line)
  traceRoundedRect(ctx, card, radius);
  ctx.strokeStyle = "rgba(65, 58, 48, 0.075)";
  ctx.lineWidth = Math.max(0.75, 0.85 * renderScale);
  ctx.stroke();

  if (typeof ctx.restore === "function") ctx.restore();
}

function drawInstantFrameOverlay(
  ctx: CanvasRenderingContext2D,
  geom: PaneFrameGeometry,
  caption: string,
  _patina: number,
  rotated: boolean,
  paneIndex: number,
  renderScale: number
) {
  if (geom.styleId === "gallery") return;
  const photo = scaleRect(geom.photoRect, renderScale);
  const isFilmStrip =
    geom.styleId === "film-35mm" || geom.styleId === "film-70mm";
  const isDiapo = geom.styleId === "diapo-ektachrome";

  if (typeof ctx.save === "function") ctx.save();

  // Physical detached-border 3D aperture:
  // On real Polaroids, Instax & Diapos, the die-cut paper mask sits physically ABOVE the glossy emulsion,
  // casting a deep soft overhang shadow onto the photo, curving gently at the corners, with a lit paper wall lip.
  if (geom.hasInnerShadow) {
    const windowRadius = Math.max(2, (isDiapo ? 6 : 3.2) * renderScale);
    const overhang = Math.max(6, (isDiapo ? 16 : 13) * renderScale);

    // 1. Subtle glossy Mylar reflection on the recessed emulsion sheet beneath the floating paper mask
    ctx.save();
    traceRoundedRect(ctx, photo, windowRadius);
    ctx.clip();

    const mylarSheen = ctx.createLinearGradient(
      photo.x,
      photo.y,
      photo.x + photo.width * 0.75,
      photo.y + photo.height * 0.55
    );
    mylarSheen.addColorStop(0, "rgba(255, 253, 248, 0.055)");
    mylarSheen.addColorStop(0.38, "rgba(255, 255, 255, 0)");
    mylarSheen.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = mylarSheen;
    ctx.fillRect(photo.x, photo.y, photo.width, photo.height);

    // 2. Deep physical overhang shadow cast by the raised white cardboard frame onto the recessed photo
    // Top overhang (strongest studio key light from upper-left)
    const topOverhang = ctx.createLinearGradient(0, photo.y, 0, photo.y + overhang);
    topOverhang.addColorStop(0, "rgba(12, 10, 8, 0.52)");
    topOverhang.addColorStop(0.28, "rgba(14, 11, 8, 0.24)");
    topOverhang.addColorStop(0.65, "rgba(14, 11, 8, 0.07)");
    topOverhang.addColorStop(1, "rgba(14, 11, 8, 0)");
    ctx.fillStyle = topOverhang;
    ctx.fillRect(photo.x, photo.y, photo.width, overhang);

    // Left overhang
    const leftOverhang = ctx.createLinearGradient(photo.x, 0, photo.x + overhang * 0.85, 0);
    leftOverhang.addColorStop(0, "rgba(12, 10, 8, 0.44)");
    leftOverhang.addColorStop(0.3, "rgba(14, 11, 8, 0.19)");
    leftOverhang.addColorStop(0.7, "rgba(14, 11, 8, 0.05)");
    leftOverhang.addColorStop(1, "rgba(14, 11, 8, 0)");
    ctx.fillStyle = leftOverhang;
    ctx.fillRect(photo.x, photo.y, overhang * 0.85, photo.height);

    // Bottom & right softer ambient-occlusion crevice (where the emulsion bows slightly under the mask)
    const botCrevice = ctx.createLinearGradient(
      0,
      photo.y + photo.height,
      0,
      photo.y + photo.height - overhang * 0.55
    );
    botCrevice.addColorStop(0, "rgba(12, 10, 8, 0.28)");
    botCrevice.addColorStop(0.45, "rgba(12, 10, 8, 0.08)");
    botCrevice.addColorStop(1, "rgba(12, 10, 8, 0)");
    ctx.fillStyle = botCrevice;
    ctx.fillRect(
      photo.x,
      photo.y + photo.height - overhang * 0.55,
      photo.width,
      overhang * 0.55
    );

    const rightCrevice = ctx.createLinearGradient(
      photo.x + photo.width,
      0,
      photo.x + photo.width - overhang * 0.5,
      0
    );
    rightCrevice.addColorStop(0, "rgba(12, 10, 8, 0.24)");
    rightCrevice.addColorStop(0.45, "rgba(12, 10, 8, 0.06)");
    rightCrevice.addColorStop(1, "rgba(12, 10, 8, 0)");
    ctx.fillStyle = rightCrevice;
    ctx.fillRect(
      photo.x + photo.width - overhang * 0.5,
      photo.y,
      overhang * 0.5,
      photo.height
    );
    ctx.restore();

    // 3. Re-mask ONLY the 4 tiny corner spandrels in the paper color so the die-cut frame cleanly rounds the photo corners
    ctx.save();
    const r = Math.min(windowRadius, photo.width / 2, photo.height / 2);
    ctx.beginPath();
    ctx.rect(photo.x - 1, photo.y - 1, photo.width + 2, photo.height + 2);
    ctx.moveTo(photo.x + r, photo.y);
    ctx.lineTo(photo.x + photo.width - r, photo.y);
    ctx.quadraticCurveTo(photo.x + photo.width, photo.y, photo.x + photo.width, photo.y + r);
    ctx.lineTo(photo.x + photo.width, photo.y + photo.height - r);
    ctx.quadraticCurveTo(
      photo.x + photo.width,
      photo.y + photo.height,
      photo.x + photo.width - r,
      photo.y + photo.height
    );
    ctx.lineTo(photo.x + r, photo.y + photo.height);
    ctx.quadraticCurveTo(photo.x, photo.y + photo.height, photo.x, photo.y + photo.height - r);
    ctx.lineTo(photo.x, photo.y + r);
    ctx.quadraticCurveTo(photo.x, photo.y, photo.x + r, photo.y);
    ctx.closePath();
    ctx.fillStyle = geom.paperColor;
    ctx.fill("evenodd");
    ctx.restore();

    // 4. Physical cut-cardboard thickness lip catching light along the inner bottom & right edge of the frame
    const lipW = Math.max(1.2, 2.1 * renderScale);
    ctx.save();
    traceRoundedRect(
      ctx,
      {
        x: photo.x - lipW * 0.45,
        y: photo.y - lipW * 0.45,
        width: photo.width + lipW * 0.9,
        height: photo.height + lipW * 0.9,
      },
      windowRadius + lipW * 0.3
    );
    const lipGrad = ctx.createLinearGradient(
      photo.x,
      photo.y,
      photo.x + photo.width,
      photo.y + photo.height
    );
    lipGrad.addColorStop(0, "rgba(42, 36, 30, 0.30)");
    lipGrad.addColorStop(0.48, "rgba(95, 86, 74, 0.14)");
    lipGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.85)");
    lipGrad.addColorStop(1, "rgba(255, 254, 250, 0.95)");
    ctx.strokeStyle = lipGrad;
    ctx.lineWidth = lipW;
    ctx.stroke();
    ctx.restore();
  } else if (isFilmStrip) {
    // Organic soft-focus darkroom negative-carrier film gate (slightly rounded organic corners + feathered mask)
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = Math.max(2, 5 * renderScale);
    traceRoundedRect(ctx, photo, Math.max(2, 3.5 * renderScale));
    ctx.strokeStyle = "rgba(8, 6, 5, 0.92)";
    ctx.lineWidth = Math.max(2.5, 4.5 * renderScale);
    ctx.stroke();

    // Faint warm orange-mask halation glow right inside the darkroom gate
    ctx.shadowBlur = 0;
    traceRoundedRect(
      ctx,
      {
        x: photo.x - 1,
        y: photo.y - 1,
        width: photo.width + 2,
        height: photo.height + 2,
      },
      Math.max(2, 4 * renderScale)
    );
    ctx.strokeStyle = "rgba(218, 134, 54, 0.16)";
    ctx.lineWidth = Math.max(0.75, renderScale);
    ctx.stroke();
    ctx.restore();
  }

  // Archival photolab / contact-sheet rubber-stamp caption inked INTO the paper via multiply blend
  const trimmed = caption.trim();
  if (trimmed && geom.chinRect && !isFilmStrip && typeof ctx.fillText === "function") {
    const chin = scaleRect(geom.chinRect, renderScale);
    const axisSpan = rotated ? chin.width : chin.height;
    const fontSize = Math.max(
      9,
      Math.min(Math.round(16 * renderScale), Math.round(axisSpan * 0.18))
    );
    const stamped = trimmed.toUpperCase();
    const tracking = Math.max(1.2, fontSize * 0.15);

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.font = `500 ${fontSize}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const chars = Array.from(stamped);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW =
      widths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, chars.length - 1) * tracking;
    const maxW = (rotated ? chin.height : chin.width) * 0.84;
    const fitScale = totalW > maxW && totalW > 0 ? maxW / totalW : 1;

    const rand = mulberry32(8191 + paneIndex * 131 + chars.length * 17);
    const stampAngle = (rand() - 0.5) * 0.012;

    if (rotated) {
      ctx.translate(chin.x + chin.width * 0.52, chin.y + chin.height / 2);
      ctx.rotate(-Math.PI / 2 + stampAngle);
    } else {
      ctx.translate(chin.x + chin.width / 2, chin.y + chin.height * 0.50);
      ctx.rotate(stampAngle);
    }
    ctx.scale(fitScale, fitScale);

    ctx.shadowColor = "rgba(42, 46, 54, 0.22)";
    ctx.shadowBlur = Math.max(0.8, 1.3 * renderScale);

    let cursorX = -totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cw = widths[i];
      const alpha = 0.52 + rand() * 0.16;
      const dy = (rand() - 0.5) * fontSize * 0.03;
      ctx.fillStyle = `rgba(38, 42, 48, ${alpha.toFixed(3)})`;
      ctx.fillText(ch, cursorX, dy);
      cursorX += cw + tracking;
    }
    ctx.restore();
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

  // Midtone soft-light tile + subtle translucent luminance tile (so grain is felt in deep blacks & white mats too)
  const softTile = document.createElement("canvas");
  softTile.width = params.noiseWidth;
  softTile.height = params.noiseHeight;
  const sctx = softTile.getContext("2d");
  if (!sctx) return;

  const directTile = document.createElement("canvas");
  directTile.width = params.noiseWidth;
  directTile.height = params.noiseHeight;
  const dctx = directTile.getContext("2d");

  const imgData = sctx.createImageData(params.noiseWidth, params.noiseHeight);
  const data = imgData.data;
  const directImg = dctx
    ? dctx.createImageData(params.noiseWidth, params.noiseHeight)
    : null;
  const ddata = directImg ? directImg.data : null;
  const rand = mulberry32(GRAIN_SEED);

  for (let i = 0; i < data.length; i += 4) {
    // Refined organic silver-halide noise (gaussian-weighted so it feels analog, not harsh digital grit)
    const g1 = ((rand() + rand() + rand() - 1.5) * 0.8 + (rand() * 2 - 1) * 0.2) * 1.18;
    if (params.monochrome) {
      const v = clampByte(128 + g1 * params.strength * 0.92);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      if (ddata) {
        ddata[i] = g1 >= 0 ? 255 : 0;
        ddata[i + 1] = g1 >= 0 ? 255 : 0;
        ddata[i + 2] = g1 >= 0 ? 255 : 0;
        ddata[i + 3] = clampByte(Math.abs(g1) * params.strength * 0.40);
      }
    } else {
      const g2 = ((rand() + rand() + rand() - 1.5) * 0.8 + (rand() * 2 - 1) * 0.2) * 1.18;
      const g3 = ((rand() + rand() + rand() - 1.5) * 0.8 + (rand() * 2 - 1) * 0.2) * 1.18;
      data[i] = clampByte(128 + g1 * params.strength * 0.92);
      data[i + 1] = clampByte(128 + g2 * params.strength * 0.92);
      data[i + 2] = clampByte(128 + g3 * params.strength * 0.92);
      if (ddata) {
        ddata[i] = clampByte(128 + g1 * params.strength * 1.05);
        ddata[i + 1] = clampByte(128 + g2 * params.strength * 1.05);
        ddata[i + 2] = clampByte(128 + g3 * params.strength * 1.05);
        ddata[i + 3] = clampByte(
          ((Math.abs(g1) + Math.abs(g2) + Math.abs(g3)) / 3) *
            params.strength *
            0.40
        );
      }
    }
    data[i + 3] = 255;
  }

  sctx.putImageData(imgData, 0, 0);
  if (dctx && directImg) dctx.putImageData(directImg, 0, 0);

  if (typeof ctx.save === "function") ctx.save();
  if (clipRects && clipRects.length > 0 && typeof ctx.clip === "function") {
    ctx.beginPath();
    for (const r of clipRects) {
      ctx.rect(r.x, r.y, r.width, r.height);
    }
    ctx.clip();
  }

  ctx.imageSmoothingEnabled = params.smooth;
  const tileW = Math.max(1, Math.round(params.noiseWidth * params.grainScale));
  const tileH = Math.max(1, Math.round(params.noiseHeight * params.grainScale));

  // Pass 1: Refined organic midtone overlay grain
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = Math.min(0.75, params.alpha * 0.62);
  for (let ty = 0; ty < height; ty += tileH) {
    for (let tx = 0; tx < width; tx += tileW) {
      ctx.drawImage(softTile, tx, ty, tileW, tileH);
    }
  }

  // Pass 2: Subtle direct micro-grain so shadows, pure blacks & white mats carry film texture
  if (dctx) {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(0.36, params.alpha * 0.28);
    for (let ty = 0; ty < height; ty += tileH) {
      for (let tx = 0; tx < width; tx += tileW) {
        ctx.drawImage(directTile, tx, ty, tileW, tileH);
      }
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
  const patina = config.frame?.patina ?? 45;
  const rotated = Boolean(config.frame?.rotated);

  const fullWidthSpan =
    layout.panes.length === 1 ? layout.canvasWidth : undefined;
  const frameGeoms = layout.panes.map((pane) =>
    computePaneFrameGeometry(pane, frameStyle, rotated, fullWidthSpan)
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

    drawInstantFrameBackdrop(ctx, geom, showShadow, patina, i, renderScale);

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

    drawInstantFrameOverlay(
      ctx,
      geom,
      caption,
      patina,
      rotated,
      i,
      renderScale
    );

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
