import { describe, expect, it } from "vitest";
import {
  assignImportedPhotos,
  filterImageFiles,
  findMissingAssignedPanes,
  hasFailedAssignedPhoto,
  reconcilePaneAssignments,
  resolvePaneSourceId,
  rotatePanes,
  swapPanes,
} from "./assignments";
import { createDefaultPane } from "./layout";
import type { PhotoAsset } from "./types";

function makePhoto(id: string): PhotoAsset {
  return {
    id,
    name: `${id}.jpg`,
    width: 1000,
    height: 1000,
    previewUrl: "",
  };
}

describe("pane photo assignment policy", () => {
  it("resolves pane 0 photo for every pane in single-photo mode and per-pane photo in multi mode", () => {
    const panes = [
      { ...createDefaultPane(), photoId: "a" },
      { ...createDefaultPane(), photoId: "b" },
      { ...createDefaultPane(), photoId: null },
    ];
    expect(resolvePaneSourceId(panes, 0, "multi")).toBe("a");
    expect(resolvePaneSourceId(panes, 1, "multi")).toBe("b");
    expect(resolvePaneSourceId(panes, 2, "multi")).toBeNull();
    expect(resolvePaneSourceId(panes, 1, "single")).toBe("a");
    expect(resolvePaneSourceId(panes, 2, "single")).toBe("a");
  });

  it("assigns imported photos wrapping from selectedPane and handles single-photo mode & excess photos", () => {
    const panes = [
      createDefaultPane(),
      createDefaultPane(),
      createDefaultPane(),
    ];
    const photos = [makePhoto("p1"), makePhoto("p2"), makePhoto("p3"), makePhoto("p4")];

    const multiWrapped = assignImportedPhotos(panes, photos, "multi", 2, 3);
    expect(multiWrapped.map((p) => p.photoId)).toEqual(["p2", "p3", "p1"]);

    const single = assignImportedPhotos(panes, photos, "single", 2, 3);
    expect(single[0].photoId).toBe("p1");
    expect(single[1].photoId).toBeNull();
  });

  it("reconciles stale assignments after a source document is closed", () => {
    const panes = [
      { ...createDefaultPane(), photoId: "closed-doc" },
      { ...createDefaultPane(), photoId: "open-doc" },
    ];
    const available = [makePhoto("open-doc")];

    expect(findMissingAssignedPanes(panes, 2, "multi", available)).toEqual([0]);

    const reconciled = reconcilePaneAssignments(panes, available);
    expect(reconciled[0].photoId).toBeNull();
    expect(reconciled[1].photoId).toBe("open-doc");
    expect(findMissingAssignedPanes(reconciled, 2, "multi", available)).toEqual([]);
  });

  it("shows a decode failure only while the failed upload is assigned to a visible pane", () => {
    const failed = new Set(["corrupt"]);
    const panes = [createDefaultPane("ready"), createDefaultPane("corrupt")];
    expect(hasFailedAssignedPhoto(panes, 2, "multi", new Set())).toBe(false);
    expect(hasFailedAssignedPhoto(panes, 2, "multi", failed)).toBe(true);
    expect(hasFailedAssignedPhoto(panes, 1, "multi", failed)).toBe(false);
    expect(hasFailedAssignedPhoto(panes, 2, "single", failed)).toBe(false);
    expect(hasFailedAssignedPhoto([panes[1], panes[0]], 2, "single", failed)).toBe(true);

    const removed = reconcilePaneAssignments(panes, [makePhoto("ready")]);
    expect(hasFailedAssignedPhoto(removed, 2, "multi", failed)).toBe(false);
    const reassigned = [panes[0], createDefaultPane("replacement")];
    expect(hasFailedAssignedPhoto(reassigned, 2, "multi", failed)).toBe(false);
  });

  it("filters dropped files to supported images by MIME type or extension", () => {
    const files = [
      { name: "sunset.jpg", type: "image/jpeg" },
      { name: "notes.txt", type: "text/plain" },
      { name: "scan.PNG", type: "" },
      { name: "archive.zip", type: "application/zip" },
      { name: "film.webp", type: "image/webp" },
    ];
    expect(filterImageFiles(files).map((f) => f.name)).toEqual([
      "sunset.jpg",
      "scan.PNG",
      "film.webp",
    ]);
  });

  it("swaps two panes immutably including photoId, crop, and caption, ignoring invalid indices", () => {
    const panes = [
      { ...createDefaultPane(), photoId: "a", zoom: 1.4, caption: "ONE" },
      { ...createDefaultPane(), photoId: "b", panX: 0.25, caption: "TWO" },
      { ...createDefaultPane(), photoId: "c" },
    ];

    const swapped = swapPanes(panes, 0, 1);
    expect(swapped.map((p) => p.photoId)).toEqual(["b", "a", "c"]);
    expect(swapped[0].panX).toBe(0.25);
    expect(swapped[0].caption).toBe("TWO");
    expect(swapped[1].zoom).toBe(1.4);
    expect(swapped[1].caption).toBe("ONE");
    // Original array is untouched
    expect(panes[0].photoId).toBe("a");

    // Out-of-bounds or identical indices are safe no-ops
    expect(swapPanes(panes, 1, 1).map((p) => p.photoId)).toEqual(["a", "b", "c"]);
    expect(swapPanes(panes, -1, 2).map((p) => p.photoId)).toEqual(["a", "b", "c"]);
    expect(swapPanes(panes, 0, 9).map((p) => p.photoId)).toEqual(["a", "b", "c"]);
  });

  it("rotates active panes forward or backward while leaving inactive trailing panes untouched", () => {
    const panes = [
      { ...createDefaultPane(), photoId: "p1" },
      { ...createDefaultPane(), photoId: "p2" },
      { ...createDefaultPane(), photoId: "p3" },
      { ...createDefaultPane(), photoId: "p4" },
    ];

    const forward3 = rotatePanes(panes, 3, "forward");
    expect(forward3.map((p) => p.photoId)).toEqual(["p3", "p1", "p2", "p4"]);

    const backward3 = rotatePanes(panes, 3, "backward");
    expect(backward3.map((p) => p.photoId)).toEqual(["p2", "p3", "p1", "p4"]);

    const forward4 = rotatePanes(panes, 4, "forward");
    expect(forward4.map((p) => p.photoId)).toEqual(["p4", "p1", "p2", "p3"]);

    // 1-pane rotation is a no-op
    expect(rotatePanes(panes, 1, "forward").map((p) => p.photoId)).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
    ]);
  });
});
