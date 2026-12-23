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

export function hasFailedAssignedPhoto(
  panes: readonly PaneState[],
  visiblePaneCount: number,
  sourceMode: SourceMode,
  failedImageIds: ReadonlySet<string>
): boolean {
  for (let i = 0; i < visiblePaneCount; i++) {
    const id = resolvePaneSourceId(panes, i, sourceMode);
    if (id != null && failedImageIds.has(id)) return true;
  }
  return false;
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

/**
 * Immutably swaps two panes (photo assignment, crop, zoom, fit mode, and caption).
 * Out-of-bounds or equal indices safely return a shallow copy.
 */
export function swapPanes(
  panes: readonly PaneState[],
  indexA: number,
  indexB: number
): PaneState[] {
  const next = panes.map((p) => ({ ...p }));
  if (
    indexA === indexB ||
    indexA < 0 ||
    indexB < 0 ||
    indexA >= next.length ||
    indexB >= next.length
  ) {
    return next;
  }
  const temp = next[indexA];
  next[indexA] = next[indexB];
  next[indexB] = temp;
  return next;
}

/**
 * Immutably rotates the first `activePaneCount` panes forward or backward
 * while leaving any inactive trailing panes untouched.
 */
export function rotatePanes(
  panes: readonly PaneState[],
  activePaneCount: number,
  direction: "forward" | "backward" = "forward"
): PaneState[] {
  const next = panes.map((p) => ({ ...p }));
  const count = Math.min(Math.max(0, Math.floor(activePaneCount)), next.length);
  if (count <= 1) return next;

  const active = next.slice(0, count);
  const rotated =
    direction === "forward"
      ? [active[count - 1], ...active.slice(0, count - 1)]
      : [...active.slice(1), active[0]];

  for (let i = 0; i < count; i++) {
    next[i] = rotated[i];
  }
  return next;
}
