import type { PaneState, PhotoAsset, SourceMode } from "./types";

/**
 * Resolves which photo ID a pane should display, honoring single-photo crop mode.
 */
export function resolvePaneSourceId(
  panes: readonly PaneState[],
  paneIndex: number,
  sourceMode: SourceMode,
  fallbackPhotoId?: string | null
): string | null {
  if (sourceMode === "single") {
    return panes[0]?.photoId ?? fallbackPhotoId ?? null;
  }
  return panes[paneIndex]?.photoId ?? null;
}

/**
 * Clears pane photo assignments that reference photos no longer present in `availablePhotos`.
 * If `autoAssignFirst` is true and pane 0 became empty while photos exist, assigns the first available photo.
 */
export function reconcilePaneAssignments(
  panes: readonly PaneState[],
  availablePhotos: readonly PhotoAsset[],
  autoAssignFirst = false
): PaneState[] {
  const validIds = new Set(availablePhotos.map((p) => p.id));
  const next = panes.map((pane) =>
    pane.photoId && !validIds.has(pane.photoId)
      ? { ...pane, photoId: null }
      : pane
  );
  if (autoAssignFirst && availablePhotos.length > 0 && next[0] && !next[0].photoId) {
    next[0] = { ...next[0], photoId: availablePhotos[0].id };
  }
  return next;
}

/**
 * Assigns newly imported photos across panes starting at `selectedPane` (wrapping around),
 * or assigns the first imported photo to pane 0 in single-photo mode.
 */
export function assignImportedPhotos(
  panes: readonly PaneState[],
  imported: readonly PhotoAsset[],
  sourceMode: SourceMode,
  selectedPane: number,
  activePaneCount: number
): PaneState[] {
  if (imported.length === 0 || panes.length === 0) return [...panes];
  const next = panes.map((p) => ({ ...p }));

  if (sourceMode === "single") {
    next[0] = { ...next[0], photoId: imported[0].id };
    return next;
  }

  const count = Math.max(1, Math.min(activePaneCount, next.length));
  const start = ((selectedPane % count) + count) % count;

  if (imported.length === 1) {
    next[start] = { ...next[start], photoId: imported[0].id };
    return next;
  }

  for (let i = 0; i < Math.min(imported.length, count); i++) {
    const idx = (start + i) % count;
    next[idx] = { ...next[idx], photoId: imported[i].id };
  }
  return next;
}

const IMAGE_FILE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|heic|heif|tiff?)$/i;

/**
 * Filters a list of dropped or picked file descriptors down to supported image files.
 */
export function filterImageFiles<T extends { name: string; type: string }>(
  files: readonly T[]
): T[] {
  return files.filter(
    (file) =>
      file.type.toLowerCase().startsWith("image/") ||
      IMAGE_FILE_EXT_RE.test(file.name)
  );
}

/**
 * Returns the indices of visible panes whose assigned photo ID is missing from `availablePhotos`.
 */
export function findMissingAssignedPanes(
  panes: readonly PaneState[],
  visiblePaneCount: number,
  sourceMode: SourceMode,
  availablePhotos: readonly PhotoAsset[]
): number[] {
  const validIds = new Set(availablePhotos.map((p) => p.id));
  const missing: number[] = [];
  for (let i = 0; i < visiblePaneCount; i++) {
    const assignedId = resolvePaneSourceId(panes, i, sourceMode);
    if (assignedId && !validIds.has(assignedId)) {
      missing.push(i);
    }
  }
  return missing;
}
