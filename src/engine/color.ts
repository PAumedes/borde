export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const HEX_PATTERN = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const DEFAULT_RGB: RgbColor = { r: 255, g: 255, b: 255 };

export function isValidHexColor(input: string): boolean {
  return HEX_PATTERN.test(input.trim());
}

export function normalizeHexColor(input: string, fallback = "#FFFFFF"): string {
  const match = input.trim().match(HEX_PATTERN);
  if (!match) return fallback;
  const raw = match[1];
  const expanded =
    raw.length === 3
      ? raw
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : raw;
  return `#${expanded.toUpperCase()}`;
}

export function parseHexColor(hex: string): RgbColor {
  if (!isValidHexColor(hex)) return { ...DEFAULT_RGB };
  const normalized = normalizeHexColor(hex).slice(1);
  const num = Number.parseInt(normalized, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}
