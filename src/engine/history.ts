import { createDefaultConfig, createDefaultPane } from "./layout";
import type { LayoutConfig } from "./types";

export const DEFAULT_MAX_HISTORY_STEPS = 50;
export const DEFAULT_COALESCE_WINDOW_MS = 450;

export interface HistoryState<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  readonly lastKey: string | null;
  readonly lastTimestamp: number;
}

export interface PushHistoryOptions {
  coalesceKey?: string;
  coalesceWindowMs?: number;
  maxSteps?: number;
  now?: number;
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    lastKey: null,
    lastTimestamp: 0,
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  options: PushHistoryOptions = {}
): HistoryState<T> {
  if (Object.is(state.present, next)) return state;

  const now = options.now ?? Date.now();
  const maxSteps = options.maxSteps ?? DEFAULT_MAX_HISTORY_STEPS;
  const coalesceWindowMs =
    options.coalesceWindowMs ?? DEFAULT_COALESCE_WINDOW_MS;
  const key = options.coalesceKey ?? null;

  const shouldCoalesce =
    key !== null &&
    state.lastKey === key &&
    state.past.length > 0 &&
    now - state.lastTimestamp <= coalesceWindowMs;

  if (shouldCoalesce) {
    return {
      ...state,
      present: next,
      future: [],
      lastTimestamp: now,
    };
  }

  const nextPast = [...state.past, state.present];
  const trimmedPast =
    nextPast.length > maxSteps
      ? nextPast.slice(nextPast.length - maxSteps)
      : nextPast;

  return {
    past: trimmedPast,
    present: next,
    future: [],
    lastKey: key,
    lastTimestamp: now,
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    lastKey: null,
    lastTimestamp: 0,
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
    lastKey: null,
    lastTimestamp: 0,
  };
}

export function replacePresentHistory<T>(
  state: HistoryState<T>,
  next: T
): HistoryState<T> {
  return {
    ...state,
    present: next,
  };
}

export function removePhotoFromHistory(
  state: HistoryState<LayoutConfig>,
  photoId: string
): HistoryState<LayoutConfig> {
  const clearPhoto = (config: LayoutConfig): LayoutConfig => {
    if (!config.panes.some((pane) => pane.photoId === photoId)) return config;
    return {
      ...config,
      panes: config.panes.map((pane) =>
        pane.photoId === photoId ? { ...pane, photoId: null } : pane
      ),
    };
  };
  return {
    ...state,
    past: state.past.map(clearPhoto),
    present: clearPhoto(state.present),
    future: state.future.map(clearPhoto),
  };
}

/**
 * Restores all layout, frame, passe-partout, grain, and export settings to
 * defaults while preserving the user's assigned photoIds across panes.
 */
export function restoreConfigPreservingPhotos(
  current: LayoutConfig
): LayoutConfig {
  const defaults = createDefaultConfig();
  return {
    ...defaults,
    panes: defaults.panes.map((_, idx) =>
      createDefaultPane(current.panes[idx]?.photoId ?? null)
    ),
  };
}

/**
 * Returns true when every editable setting in `config` equals the default
 * configuration (ignoring which photos are currently assigned to panes).
 */
export function isDefaultConfig(config: LayoutConfig): boolean {
  const baseline = restoreConfigPreservingPhotos(config);
  return (
    config.aspectRatio === baseline.aspectRatio &&
    config.customWidth === baseline.customWidth &&
    config.customHeight === baseline.customHeight &&
    config.scale === baseline.scale &&
    config.carouselSlides === baseline.carouselSlides &&
    config.template === baseline.template &&
    config.splitRatio === baseline.splitRatio &&
    config.sourceMode === baseline.sourceMode &&
    config.backgroundColor.toUpperCase() ===
      baseline.backgroundColor.toUpperCase() &&
    config.passePartout.marginPercent === baseline.passePartout.marginPercent &&
    config.passePartout.galleryOffsetPercent ===
      baseline.passePartout.galleryOffsetPercent &&
    config.passePartout.gutterPx === baseline.passePartout.gutterPx &&
    config.passePartout.keylinePx === baseline.passePartout.keylinePx &&
    config.passePartout.keylineColor.toUpperCase() ===
      baseline.passePartout.keylineColor.toUpperCase() &&
    config.frame.style === baseline.frame.style &&
    config.frame.caption === baseline.frame.caption &&
    config.frame.showShadow === baseline.frame.showShadow &&
    config.frame.rotated === baseline.frame.rotated &&
    config.grain.amount === baseline.grain.amount &&
    config.grain.size === baseline.grain.size &&
    config.grain.roughness === baseline.grain.roughness &&
    config.grain.monochrome === baseline.grain.monochrome &&
    config.grain.target === baseline.grain.target &&
    config.exportConfig.mode === baseline.exportConfig.mode &&
    config.exportConfig.jpegQuality === baseline.exportConfig.jpegQuality &&
    config.exportConfig.convertToSrgb === baseline.exportConfig.convertToSrgb &&
    config.exportConfig.fileNamePrefix ===
      baseline.exportConfig.fileNamePrefix &&
    config.panes.length === baseline.panes.length &&
    config.panes.every(
      (pane, idx) =>
        pane.fitMode === baseline.panes[idx].fitMode &&
        pane.zoom === baseline.panes[idx].zoom &&
        pane.panX === baseline.panes[idx].panX &&
        pane.panY === baseline.panes[idx].panY &&
        (pane.caption ?? "") === (baseline.panes[idx].caption ?? "")
    )
  );
}
