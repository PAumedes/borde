import type { Locale } from "../i18n/translations";
import { normalizeHexColor } from "./color";
import { FRAME_STYLES } from "./frames";
import {
  ASPECT_RATIO_PRESETS,
  clamp,
  createDefaultConfig,
  TEMPLATES,
} from "./layout";
import { extractPresetSettings, type PresetSettings } from "./presets";
import type {
  AspectRatioId,
  FrameStyleId,
  LayoutConfig,
  TemplateId,
} from "./types";

const VALID_ASPECT_IDS = new Set<string>(ASPECT_RATIO_PRESETS.map((p) => p.id));
const VALID_TEMPLATE_IDS = new Set<string>(TEMPLATES.map((t) => t.id));
const VALID_FRAME_IDS = new Set<string>(FRAME_STYLES.map((f) => f.id));

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const padded = encoded
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(encoded.length / 4) * 4, "=");
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeLookParam(config: LayoutConfig): string {
  return toBase64Url(JSON.stringify(extractPresetSettings(config)));
}

export function decodeLookParam(
  param: string | null | undefined
): PresetSettings | null {
  if (!param) return null;
  const json = fromBase64Url(param.trim());
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<PresetSettings>;
    if (!raw || typeof raw !== "object") return null;
    const base = extractPresetSettings(createDefaultConfig());

    const aspectRatio =
      typeof raw.aspectRatio === "string" && VALID_ASPECT_IDS.has(raw.aspectRatio)
        ? (raw.aspectRatio as AspectRatioId)
        : base.aspectRatio;
    const template =
      typeof raw.template === "string" && VALID_TEMPLATE_IDS.has(raw.template)
        ? (raw.template as TemplateId)
        : base.template;
    const frameStyle =
      typeof raw.frame?.style === "string" && VALID_FRAME_IDS.has(raw.frame.style)
        ? (raw.frame.style as FrameStyleId)
        : base.frame.style;

    return {
      aspectRatio,
      customWidth: clamp(
        Number(raw.customWidth) || base.customWidth,
        200,
        6000
      ),
      customHeight: clamp(
        Number(raw.customHeight) || base.customHeight,
        200,
        6000
      ),
      scale: raw.scale === 2 ? 2 : 1,
      template,
      splitRatio: clamp(
        typeof raw.splitRatio === "number" ? raw.splitRatio : base.splitRatio,
        0.25,
        0.75
      ),
      sourceMode: raw.sourceMode === "single" ? "single" : "multi",
      backgroundColor:
        (typeof raw.backgroundColor === "string" &&
          normalizeHexColor(raw.backgroundColor)) ||
        base.backgroundColor,
      passePartout: {
        marginPercent: clamp(
          typeof raw.passePartout?.marginPercent === "number"
            ? raw.passePartout.marginPercent
            : base.passePartout.marginPercent,
          0,
          25
        ),
        galleryOffsetPercent: clamp(
          typeof raw.passePartout?.galleryOffsetPercent === "number"
            ? raw.passePartout.galleryOffsetPercent
            : base.passePartout.galleryOffsetPercent,
          0,
          12
        ),
        gutterPx: clamp(
          typeof raw.passePartout?.gutterPx === "number"
            ? raw.passePartout.gutterPx
            : base.passePartout.gutterPx,
          0,
          80
        ),
        keylinePx: clamp(
          typeof raw.passePartout?.keylinePx === "number"
            ? raw.passePartout.keylinePx
            : base.passePartout.keylinePx,
          0,
          8
        ),
        keylineColor:
          (typeof raw.passePartout?.keylineColor === "string" &&
            normalizeHexColor(raw.passePartout.keylineColor)) ||
          base.passePartout.keylineColor,
      },
      frame: {
        style: frameStyle,
        caption:
          typeof raw.frame?.caption === "string"
            ? raw.frame.caption.slice(0, 48)
            : base.frame.caption,
        showShadow:
          typeof raw.frame?.showShadow === "boolean"
            ? raw.frame.showShadow
            : base.frame.showShadow,
        rotated:
          typeof raw.frame?.rotated === "boolean"
            ? raw.frame.rotated
            : base.frame.rotated,
      },
      grain: {
        amount: clamp(
          typeof raw.grain?.amount === "number"
            ? raw.grain.amount
            : base.grain.amount,
          0,
          100
        ),
        size: clamp(
          typeof raw.grain?.size === "number"
            ? raw.grain.size
            : base.grain.size,
          0.5,
          3
        ),
        roughness: clamp(
          typeof raw.grain?.roughness === "number"
            ? raw.grain.roughness
            : base.grain.roughness,
          0,
          100
        ),
        monochrome:
          typeof raw.grain?.monochrome === "boolean"
            ? raw.grain.monochrome
            : base.grain.monochrome,
        target: raw.grain?.target === "canvas" ? "canvas" : "photos",
      },
    };
  } catch {
    return null;
  }
}

export function buildShareableLookUrl(
  baseHref: string,
  config: LayoutConfig,
  locale: Locale
): string {
  const url = new URL(baseHref);
  url.searchParams.set("lang", locale);
  url.searchParams.set("look", encodeLookParam(config));
  return url.toString();
}
