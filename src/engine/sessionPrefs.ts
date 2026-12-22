import type { Locale } from "../i18n/translations";
import { clamp, createDefaultConfig } from "./layout";
import {
  applyPresetPreservingPhotos,
  extractPresetSettings,
  type PresetSettings,
  type StorageLike,
} from "./presets";
import type { ExportConfig, LayoutConfig } from "./types";

const LOCALE_KEY = "borde.locale.v1";
const LAST_SETTINGS_KEY = "borde.lastSettings.v1";

interface StoredWorkspaceSnapshot {
  settings: PresetSettings;
  exportConfig?: Partial<ExportConfig>;
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadSavedLocale(
  storage: StorageLike | null = getDefaultStorage()
): Locale | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(LOCALE_KEY);
    return val === "en" || val === "es" ? val : null;
  } catch {
    return null;
  }
}

export function saveSavedLocale(
  locale: Locale,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCALE_KEY, locale);
  } catch {
    // Ignore storage restrictions
  }
}

export function loadLastConfig(
  storage: StorageLike | null = getDefaultStorage()
): LayoutConfig | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(LAST_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWorkspaceSnapshot>;
    if (!parsed || typeof parsed !== "object" || !parsed.settings) return null;

    const base = createDefaultConfig();
    const withSettings = applyPresetPreservingPhotos(base, {
      id: "last-session",
      name: "Last Session",
      builtIn: false,
      settings: parsed.settings,
    });

    const savedExport = parsed.exportConfig;
    return {
      ...withSettings,
      exportConfig: {
        mode: savedExport?.mode === "psd" ? "psd" : base.exportConfig.mode,
        jpegQuality: clamp(
          typeof savedExport?.jpegQuality === "number"
            ? savedExport.jpegQuality
            : base.exportConfig.jpegQuality,
          60,
          100
        ),
        convertToSrgb:
          typeof savedExport?.convertToSrgb === "boolean"
            ? savedExport.convertToSrgb
            : base.exportConfig.convertToSrgb,
        fileNamePrefix:
          typeof savedExport?.fileNamePrefix === "string"
            ? savedExport.fileNamePrefix.slice(0, 48)
            : base.exportConfig.fileNamePrefix,
      },
    };
  } catch {
    return null;
  }
}

export function saveLastConfig(
  config: LayoutConfig,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    const payload: StoredWorkspaceSnapshot = {
      settings: extractPresetSettings(config),
      exportConfig: { ...config.exportConfig },
    };
    storage.setItem(LAST_SETTINGS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or privacy restrictions
  }
}
