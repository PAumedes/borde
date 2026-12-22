import { describe, expect, it } from "vitest";
import {
  assignImportedPhotos,
  filterImageFiles,
  findMissingAssignedPanes,
  reconcilePaneAssignments,
  resolvePaneSourceId,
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
});
