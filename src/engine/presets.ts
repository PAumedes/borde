import type { TranslationKey } from "../i18n/translations";
import {
  computePaneFrameGeometry,
  getFrameStyleDef,
  type FrameFamily,
  type PaneFrameGeometry,
} from "./frames";
import {
  computeLayout,
  createDefaultConfig,
  normalizeCarouselSlides,
} from "./layout";
import type {
  AspectRatioId,
  FrameConfig,
  GrainConfig,
  LayoutConfig,
  PassePartoutConfig,
  SourceMode,
  TemplateId,
} from "./types";

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface PresetSettings {
  aspectRatio: AspectRatioId;
  customWidth: number;
  customHeight: number;
  scale: 1 | 2;
  carouselSlides?: number;
  template: TemplateId;
  splitRatio: number;
  sourceMode: SourceMode;
  backgroundColor: string;
  passePartout: PassePartoutConfig;
  frame: FrameConfig;
  grain: GrainConfig;
}

export interface BordePreset {
  id: string;
  name: string;
  nameKey?: TranslationKey;
  builtIn: boolean;
  settings: PresetSettings;
}

const STORAGE_KEY = "borde.customPresets.v1";

function buildPresetSettings(
  overrides: Partial<Omit<PresetSettings, "passePartout" | "frame" | "grain">> & {
    passePartout?: Partial<PassePartoutConfig>;
    frame?: Partial<FrameConfig>;
    grain?: Partial<GrainConfig>;
  }
): PresetSettings {
  const base = createDefaultConfig();
  return {
    aspectRatio: overrides.aspectRatio ?? base.aspectRatio,
    customWidth: overrides.customWidth ?? base.customWidth,
    customHeight: overrides.customHeight ?? base.customHeight,
    scale: overrides.scale ?? base.scale,
    carouselSlides: normalizeCarouselSlides(
      overrides.carouselSlides ?? base.carouselSlides
    ),
    template: overrides.template ?? base.template,
    splitRatio: overrides.splitRatio ?? base.splitRatio,
    sourceMode: overrides.sourceMode ?? base.sourceMode,
    backgroundColor: overrides.backgroundColor ?? base.backgroundColor,
    passePartout: { ...base.passePartout, ...overrides.passePartout },
    frame: { ...base.frame, ...overrides.frame },
    grain: { ...base.grain, ...overrides.grain },
  };
}

export const BUILT_IN_PRESETS: readonly BordePreset[] = Object.freeze([
  {
    id: "gallery-4x5",
    name: "Gallery 4:5",
    nameKey: "preset.gallery4x5",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "4:5",
      template: "single",
      backgroundColor: "#F6F4EF",
      passePartout: {
        marginPercent: 9,
        galleryOffsetPercent: 3,
        keylinePx: 1,
        keylineColor: "#DDD8CE",
      },
      frame: { style: "gallery" },
      grain: { amount: 18, size: 1.0, roughness: 45, target: "photos" },
    }),
  },
  {
    id: "minimal-dupla",
    name: "Minimal Dupla",
    nameKey: "preset.minimalDupla",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "4:5",
      template: "diptych-col",
      backgroundColor: "#FFFFFF",
      passePartout: {
        marginPercent: 7,
        galleryOffsetPercent: 0,
        gutterPx: 20,
        keylinePx: 0,
      },
      frame: { style: "gallery" },
      grain: { amount: 0 },
    }),
  },
  {
    id: "polaroid-story",
    name: "Polaroid Story",
    nameKey: "preset.polaroidStory",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "9:16",
      template: "single",
      backgroundColor: "#141414",
      passePartout: { marginPercent: 8, galleryOffsetPercent: 0 },
      frame: { style: "polaroid-600", showShadow: true, rotated: false },
      grain: { amount: 24, size: 1.1, roughness: 52, target: "photos" },
    }),
  },
  {
    id: "portra-35mm",
    name: "Portra 35mm",
    nameKey: "preset.portra35mm",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "4:5",
      template: "single",
      backgroundColor: "#111111",
      passePartout: { marginPercent: 6, galleryOffsetPercent: 0 },
      frame: { style: "film-35mm", showShadow: false },
      grain: { amount: 30, size: 1.1, roughness: 55, target: "photos" },
    }),
  },
  {
    id: "ektachrome-slide",
    name: "Ektachrome Slide",
    nameKey: "preset.ektachromeSlide",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "1:1",
      template: "single",
      backgroundColor: "#E8E4DC",
      passePartout: { marginPercent: 9, galleryOffsetPercent: 0 },
      frame: { style: "diapo-ektachrome", showShadow: true },
      grain: { amount: 20, size: 1.0, roughness: 48, target: "photos" },
    }),
  },
  {
    id: "panorama-carousel",
    name: "Panorama Carousel",
    nameKey: "preset.panoramaCarousel",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "4:5",
      carouselSlides: 3,
      template: "single",
      backgroundColor: "#F6F4EF",
      passePartout: {
        marginPercent: 7,
        galleryOffsetPercent: 2,
        keylinePx: 1,
        keylineColor: "#DDD8CE",
      },
      frame: { style: "gallery" },
      grain: { amount: 15, size: 1.0, roughness: 45, target: "photos" },
    }),
  },
  {
    id: "contact-sheet-2x2",
    name: "Contact Sheet 2×2",
    nameKey: "preset.contactSheet2x2",
    builtIn: true,
    settings: buildPresetSettings({
      aspectRatio: "4:5",
      carouselSlides: 1,
      template: "quad-grid",
      backgroundColor: "#141414",
      passePartout: {
        marginPercent: 6,
        galleryOffsetPercent: 0,
        gutterPx: 14,
        keylinePx: 0,
      },
      frame: { style: "gallery" },
      grain: { amount: 16, size: 1.0, roughness: 46, target: "photos" },
    }),
  },
]);

export function extractPresetSettings(config: LayoutConfig): PresetSettings {
  return {
    aspectRatio: config.aspectRatio,
    customWidth: config.customWidth,
    customHeight: config.customHeight,
    scale: config.scale,
    carouselSlides: normalizeCarouselSlides(config.carouselSlides),
    template: config.template,
    splitRatio: config.splitRatio,
    sourceMode: config.sourceMode,
    backgroundColor: config.backgroundColor,
    passePartout: { ...config.passePartout },
    frame: { ...config.frame },
    grain: { ...config.grain },
  };
}

export function applyPresetPreservingPhotos(
  current: LayoutConfig,
  preset: BordePreset
): LayoutConfig {
  const s = preset.settings;
  return {
    ...current,
    aspectRatio: s.aspectRatio,
    customWidth: s.customWidth,
    customHeight: s.customHeight,
    scale: s.scale,
    carouselSlides: normalizeCarouselSlides(s.carouselSlides),
    template: s.template,
    splitRatio: s.splitRatio,
    sourceMode: s.sourceMode,
    backgroundColor: s.backgroundColor,
    passePartout: { ...s.passePartout },
    frame: { ...s.frame },
    grain: { ...s.grain },
    panes: current.panes.map((p) => ({ ...p })),
    exportConfig: { ...current.exportConfig },
  };
}

export function createCustomPreset(
  rawName: string,
  config: LayoutConfig,
  id = `custom-${Date.now()}`
): BordePreset {
  const name = rawName.trim().slice(0, 32) || "Custom Preset";
  return {
    id,
    name,
    builtIn: false,
    settings: extractPresetSettings(config),
  };
}

export function deleteCustomPreset(
  presets: readonly BordePreset[],
  id: string
): BordePreset[] {
  return presets.filter((p) => p.id !== id);
}

function arePresetSettingsEqual(a: PresetSettings, b: PresetSettings): boolean {
  return (
    a.aspectRatio === b.aspectRatio &&
    a.customWidth === b.customWidth &&
    a.customHeight === b.customHeight &&
    a.scale === b.scale &&
    normalizeCarouselSlides(a.carouselSlides) ===
      normalizeCarouselSlides(b.carouselSlides) &&
    a.template === b.template &&
    Math.abs(a.splitRatio - b.splitRatio) < 1e-6 &&
    a.sourceMode === b.sourceMode &&
    a.backgroundColor.toUpperCase() === b.backgroundColor.toUpperCase() &&
    a.passePartout.marginPercent === b.passePartout.marginPercent &&
    a.passePartout.galleryOffsetPercent === b.passePartout.galleryOffsetPercent &&
    a.passePartout.gutterPx === b.passePartout.gutterPx &&
    a.passePartout.keylinePx === b.passePartout.keylinePx &&
    a.passePartout.keylineColor.toUpperCase() ===
      b.passePartout.keylineColor.toUpperCase() &&
    a.frame.style === b.frame.style &&
    a.frame.caption === b.frame.caption &&
    a.frame.showShadow === b.frame.showShadow &&
    a.frame.rotated === b.frame.rotated &&
    a.grain.amount === b.grain.amount &&
    a.grain.size === b.grain.size &&
    a.grain.roughness === b.grain.roughness &&
    a.grain.monochrome === b.grain.monochrome &&
    a.grain.target === b.grain.target
  );
}

export function findMatchingPresetId(
  config: LayoutConfig,
  presets: readonly BordePreset[]
): string | null {
  const current = extractPresetSettings(config);
  for (const preset of presets) {
    if (arePresetSettingsEqual(current, preset.settings)) {
      return preset.id;
    }
  }
  return null;
}

export interface PresetPreviewGeometry {
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  family: FrameFamily;
  paperColor: string;
  keylinePx: number;
  keylineColor: string;
  panes: PaneFrameGeometry[];
}

export function computePresetPreviewGeometry(
  preset: BordePreset
): PresetPreviewGeometry {
  const config = applyPresetPreservingPhotos(createDefaultConfig(), preset);
  const layout = computeLayout(config);
  const styleDef = getFrameStyleDef(config.frame.style);
  const panes = layout.panes.map((paneRect) =>
    computePaneFrameGeometry(
      paneRect,
      config.frame.style,
      config.frame.rotated,
      layout.panes.length === 1 ? layout.canvasWidth : undefined
    )
  );

  return {
    canvasWidth: layout.canvasWidth,
    canvasHeight: layout.canvasHeight,
    backgroundColor: config.backgroundColor,
    family: styleDef.family,
    paperColor: styleDef.paperColor,
    keylinePx: config.passePartout.keylinePx,
    keylineColor: config.passePartout.keylineColor,
    panes,
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadCustomPresets(
  storage: StorageLike | null = getDefaultStorage()
): BordePreset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BordePreset =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as BordePreset).id === "string" &&
        typeof (item as BordePreset).name === "string" &&
        Boolean((item as BordePreset).settings)
    );
  } catch {
    return [];
  }
}

export function saveCustomPresets(
  presets: readonly BordePreset[],
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore restricted/full storage environments
  }
}
