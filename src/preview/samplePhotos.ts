import type { PhotoAsset } from "../engine/types";

function renderSampleImage(
  width: number,
  height: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    painter(ctx, width, height);
  }
  return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Generates three photography-inspired sample plates locally so the browser
 * preview works immediately with zero external network dependencies.
 */
export function createSamplePhotos(): PhotoAsset[] {
  const archUrl = renderSampleImage(1200, 1500, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#1d3557");
    sky.addColorStop(0.5, "#457b9d");
    sky.addColorStop(1, "#e9c46a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sunlit warm concrete facade
    ctx.fillStyle = "#d9c5b2";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.28);
    ctx.lineTo(w * 0.64, h * 0.14);
    ctx.lineTo(w * 0.64, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Deep shadow side
    ctx.fillStyle = "#2b2d42";
    ctx.beginPath();
    ctx.moveTo(w * 0.64, h * 0.14);
    ctx.lineTo(w, h * 0.25);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.64, h);
    ctx.closePath();
    ctx.fill();

    // Architectural window grid
    ctx.fillStyle = "#1b263b";
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        const wx = w * 0.08 + col * (w * 0.16);
        const wy = h * 0.34 + row * (h * 0.11);
        ctx.fillRect(wx, wy, w * 0.1, h * 0.065);
      }
    }

    // Diagonal golden light beam
    const beam = ctx.createLinearGradient(0, h * 0.2, w * 0.7, h * 0.8);
    beam.addColorStop(0, "rgba(255, 214, 153, 0.35)");
    beam.addColorStop(1, "rgba(255, 214, 153, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
  });

  const coastUrl = renderSampleImage(1500, 1000, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#102542");
    grad.addColorStop(0.45, "#c97b63");
    grad.addColorStop(0.58, "#f4a261");
    grad.addColorStop(0.6, "#1f363d");
    grad.addColorStop(1, "#0b132b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    const sun = ctx.createRadialGradient(
      w * 0.52,
      h * 0.55,
      10,
      w * 0.52,
      h * 0.55,
      w * 0.28
    );
    sun.addColorStop(0, "rgba(255, 241, 208, 0.95)");
    sun.addColorStop(0.35, "rgba(244, 162, 97, 0.45)");
    sun.addColorStop(1, "rgba(244, 162, 97, 0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Distant headland silhouette
    ctx.fillStyle = "#16262e";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.6);
    ctx.quadraticCurveTo(w * 0.22, h * 0.48, w * 0.42, h * 0.6);
    ctx.lineTo(0, h * 0.6);
    ctx.fill();

    // Subtle water reflections
    ctx.fillStyle = "rgba(255, 226, 180, 0.24)";
    for (let i = 0; i < 18; i++) {
      const ry = h * 0.62 + i * 18;
      const rw = Math.max(40, 260 - i * 10);
      ctx.fillRect(w * 0.52 - rw / 2, ry, rw, 4);
    }
  });

  const studioUrl = renderSampleImage(1200, 1500, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#e6dfd5");
    bg.addColorStop(1, "#b8a99a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Editorial shadow cast
    ctx.fillStyle = "rgba(38, 32, 28, 0.16)";
    ctx.beginPath();
    ctx.ellipse(w * 0.56, h * 0.78, w * 0.34, h * 0.06, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Ceramic vessel
    const vase = ctx.createLinearGradient(w * 0.3, 0, w * 0.7, 0);
    vase.addColorStop(0, "#3a322d");
    vase.addColorStop(0.45, "#6b5b4f");
    vase.addColorStop(1, "#231f1d");
    ctx.fillStyle = vase;
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.36);
    ctx.bezierCurveTo(w * 0.24, h * 0.5, w * 0.28, h * 0.76, w * 0.4, h * 0.78);
    ctx.lineTo(w * 0.6, h * 0.78);
    ctx.bezierCurveTo(w * 0.72, h * 0.76, w * 0.76, h * 0.5, w * 0.58, h * 0.36);
    ctx.closePath();
    ctx.fill();

    // Botanical stems
    ctx.strokeStyle = "#2d4739";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.37);
    ctx.quadraticCurveTo(w * 0.45, h * 0.2, w * 0.33, h * 0.12);
    ctx.moveTo(w * 0.51, h * 0.37);
    ctx.quadraticCurveTo(w * 0.58, h * 0.22, w * 0.7, h * 0.15);
    ctx.stroke();

    ctx.fillStyle = "#3b5e4c";
    const leaves = [
      [0.37, 0.22, -0.6],
      [0.44, 0.28, -0.3],
      [0.62, 0.24, 0.5],
      [0.68, 0.17, 0.8],
      [0.54, 0.19, 0.1],
    ];
    for (const [lx, ly, rot] of leaves) {
      ctx.save();
      ctx.translate(w * lx, h * ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  return [
    {
      id: "sample-arch",
      name: "Golden Facade.jpg",
      width: 1200,
      height: 1500,
      previewUrl: archUrl,
    },
    {
      id: "sample-coast",
      name: "Twilight Coast.jpg",
      width: 1500,
      height: 1000,
      previewUrl: coastUrl,
    },
    {
      id: "sample-studio",
      name: "Studio Still Life.jpg",
      width: 1200,
      height: 1500,
      previewUrl: studioUrl,
    },
  ];
}
