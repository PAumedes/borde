import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultConfig } from "../engine/layout";
import type { PhotoAsset } from "../engine/types";
import {
  openExternalUrl,
  runPhotoshopBuild,
  type PsDocument,
  type UxpFileEntry,
  type UxpModule,
  type UxpPsModule,
} from "./photoshopBridge";

type MockState = {
  docs: PsDocument[];
  activeDoc: PsDocument | null;
  calls: Record<string, unknown>[];
  nextDocId: number;
};

function installMockUxp(
  state: MockState,
  options: {
    failNewDoc?: boolean;
    cancelSave?: boolean;
    openExternal?: NonNullable<NonNullable<UxpModule["shell"]>["openExternal"]>;
    onBatchPlay?: (
      descriptors: Record<string, unknown>[]
    ) => Record<string, unknown>[] | null;
  } = {}
) {
  const saveEntry: UxpFileEntry = {
    name: "out.jpg",
    nativePath: "/tmp/out.jpg",
    isFile: true,
  };

  const ps: UxpPsModule = {
    app: {
      get activeDocument() {
        return state.activeDoc;
      },
      get documents() {
        return state.docs;
      },
    },
    core: {
      executeAsModal: async (fn) => {
        await fn();
      },
    },
    action: {
      batchPlay: async (descriptors) => {
        state.calls.push(...descriptors);
        if (options.onBatchPlay) {
          const custom = options.onBatchPlay(descriptors);
          if (custom) return custom;
        }
        return descriptors.map((desc) => {
          if (
            desc._obj === "make" &&
            (desc.new as Record<string, unknown> | undefined)?._obj ===
              "document"
          ) {
            if (options.failNewDoc) {
              return { _obj: "error", message: "Out of scratch disk" };
            }
            const doc: PsDocument = {
              id: state.nextDocId++,
              title: "IG Frame Studio",
              width: 1080,
              height: 1350,
            };
            state.docs.push(doc);
            state.activeDoc = doc;
            return { documentID: doc.id };
          }
          if (desc._obj === "duplicate") {
            const doc: PsDocument = {
              id: state.nextDocId++,
              title: "IG Frame Studio Temp Copy",
              width: 3000,
              height: 2000,
              layers: [{
                id: 100,
                duplicate: async (target: PsDocument) => {
                  state.calls.push({ _obj: "duplicate-layer", documentId: target.id });
                  return { id: 101 };
                },
              }],
            };
            state.docs.push(doc);
            state.activeDoc = doc;
            return { documentID: doc.id };
          }
          if (desc._obj === "get") {
            return {
              boundsNoEffects: {
                left: { _value: 0 },
                top: { _value: 0 },
                right: { _value: 3000 },
                bottom: { _value: 2000 },
              },
            };
          }
          if (desc._obj === "close") {
            const target = desc._target as Array<{ _id?: number }> | undefined;
            const idToClose = target?.[0]?._id ?? state.activeDoc?.id;
            state.docs = state.docs.filter((d) => d.id !== idToClose);
            state.activeDoc = state.docs[state.docs.length - 1] ?? null;
          }
          return { _obj: "ok" };
        });
      },
    },
  };

  const createSessionToken = vi.fn((entry: UxpFileEntry) => `token:${entry.name}`);
  const uxp: UxpModule = {
    shell: { openExternal: options.openExternal },
    storage: {
      localFileSystem: {
        getFileForOpening: vi.fn(async () => null),
        getFileForSaving: vi.fn(async () =>
          options.cancelSave ? null : saveEntry
        ),
        createSessionToken,
      },
    },
  };

  (globalThis as unknown as { require?: (id: string) => unknown }).require = (
    id: string
  ) => {
    if (id === "photoshop") return ps;
    if (id === "uxp") return uxp;
    throw new Error(`Unknown module ${id}`);
  };

  return { createSessionToken };
}

afterEach(() => {
  delete (globalThis as unknown as { require?: unknown }).require;
});

it("uses UXP consent text and propagates a link launch failure", async () => {
  const openExternal = vi.fn(async () => "Launch denied");
  installMockUxp(
    { docs: [], activeDoc: null, calls: [], nextDocId: 1 },
    { openExternal }
  );
  await expect(openExternalUrl("https://example.com", "Open help?")).rejects.toThrow("Launch denied");
  expect(openExternal).toHaveBeenCalledWith("https://example.com", "Open help?");
});

describe("runPhotoshopBuild safety & UXP bridge", () => {
  it("never flattens, saves, or closes the original document if working-doc creation fails", async () => {
    const originalDoc: PsDocument = {
      id: 1,
      title: "Original.psd",
      width: 4000,
      height: 3000,
    };
    const state: MockState = {
      docs: [originalDoc],
      activeDoc: originalDoc,
      calls: [],
      nextDocId: 2,
    };
    installMockUxp(state, { failNewDoc: true });

    const cfg = createDefaultConfig();
    await expect(runPhotoshopBuild(cfg, [])).rejects.toThrow(
      /Out of scratch disk/
    );

    expect(state.docs).toEqual([originalDoc]);
    expect(state.calls.some((c) => c._obj === "convertToProfile")).toBe(false);
    expect(state.calls.some((c) => c._obj === "save")).toBe(false);
    expect(state.calls.some((c) => c._obj === "close")).toBe(false);
  });

  it("duplicates open source documents merged and never alters selection on the original", async () => {
    const originalDoc: PsDocument = {
      id: 10,
      title: "Portrait.psd",
      width: 3000,
      height: 2000,
    };
    const state: MockState = {
      docs: [originalDoc],
      activeDoc: originalDoc,
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.panes[0].photoId = "ps-doc-10";
    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "Portrait.psd",
      width: 3000,
      height: 2000,
      previewUrl: "",
      psDocumentId: 10,
    };

    const result = await runPhotoshopBuild(cfg, [asset]);
    expect(result.outcome).toBe("exported-srgb-jpeg");

    // Original document must still be open and never targeted by close
    expect(state.docs).toEqual([originalDoc]);
    const closeCalls = state.calls.filter((c) => c._obj === "close");
    for (const c of closeCalls) {
      expect(c._target).not.toEqual([{ _ref: "document", _id: 10 }]);
    }

    // Must have duplicated doc 10 merged instead of running selectAll on doc 10
    expect(
      state.calls.some(
        (c) =>
          c._obj === "duplicate" &&
          c.merged === true &&
          JSON.stringify(c._target) === JSON.stringify([{ _ref: "document", _id: 10 }])
      )
    ).toBe(true);
    expect(state.calls).toContainEqual({ _obj: "duplicate-layer", documentId: 11 });
    expect(state.calls.some((c) => c._obj === "copyMerged" || c._obj === "paste")).toBe(false);
  });

  it("uses UXP createSessionToken for local file placeEvent and reads real layer bounds", async () => {
    const state: MockState = {
      docs: [],
      activeDoc: null,
      calls: [],
      nextDocId: 1,
    };
    const { createSessionToken } = installMockUxp(state);

    const entry: UxpFileEntry = {
      name: "street.jpg",
      nativePath: "/Users/patricio/street.jpg",
      isFile: true,
    };
    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.panes[0].photoId = "uxp-file-1";
    const asset: PhotoAsset = {
      id: "uxp-file-1",
      name: "street.jpg",
      width: 0,
      height: 0,
      previewUrl: "",
      nativePath: entry.nativePath,
      uxpFileEntry: entry,
    };

    const result = await runPhotoshopBuild(cfg, [asset]);
    expect(result.outcome).toBe("created-psd");
    expect(createSessionToken).toHaveBeenCalledWith(entry);

    const placeCall = state.calls.find((c) => c._obj === "placeEvent");
    expect(placeCall?.null).toEqual({
      _path: "token:street.jpg",
      _kind: "local",
    });
    expect(state.calls.some((c) => c._obj === "get")).toBe(true);
  });

  it("returns cancelled outcome without running Photoshop actions if user cancels Save dialog", async () => {
    const state: MockState = {
      docs: [],
      activeDoc: null,
      calls: [],
      nextDocId: 1,
    };
    installMockUxp(state, { cancelSave: true });

    const cfg = createDefaultConfig();
    const result = await runPhotoshopBuild(cfg, []);
    expect(result.outcome).toBe("cancelled");
    expect(state.calls).toHaveLength(0);
  });

  it("rejects stale photo assignments before opening Save dialog or creating a document", async () => {
    const state: MockState = {
      docs: [],
      activeDoc: null,
      calls: [],
      nextDocId: 1,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.panes[0].photoId = "ps-doc-closed-999";

    await expect(runPhotoshopBuild(cfg, [])).rejects.toThrow(
      /no longer available/i
    );
    expect(state.calls).toHaveLength(0);
  });

  it("rejects a cached Photoshop asset whose source document has since closed", async () => {
    const state: MockState = { docs: [], activeDoc: null, calls: [], nextDocId: 1 };
    installMockUxp(state);
    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.panes[0].photoId = "closed";
    await expect(runPhotoshopBuild(cfg, [{
      id: "closed", name: "closed.psd", width: 100, height: 100,
      previewUrl: "", psDocumentId: 99,
    }])).rejects.toThrow(/no longer available/i);
    expect(state.calls).toHaveLength(0);
  });

  it("creates an editable frame card layer and aperture mask for instant styles in Photoshop", async () => {
    const state: MockState = {
      docs: [{ id: 10, title: "portrait.psd", width: 2000, height: 2500 }],
      activeDoc: { id: 10, title: "portrait.psd", width: 2000, height: 2500 },
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.frame.style = "polaroid-600";
    cfg.panes[0].photoId = "ps-doc-10";

    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "portrait.psd",
      width: 2000,
      height: 2500,
      previewUrl: "",
      psDocumentId: 10,
    };

    const result = await runPhotoshopBuild(cfg, [asset]);
    expect(result.outcome).toBe("created-psd");
    expect(
      state.calls.some(
        (c) =>
          c._obj === "make" &&
          JSON.stringify(c.using ?? "").includes("Frame 1 · polaroid-600")
      )
    ).toBe(true);
  });

  it("applies dropShadow, recessed innerShadow, and caption text layer for paper-card frames", async () => {
    const state: MockState = {
      docs: [{ id: 10, title: "portrait.psd", width: 2000, height: 2500 }],
      activeDoc: { id: 10, title: "portrait.psd", width: 2000, height: 2500 },
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.frame.style = "polaroid-600";
    cfg.frame.showShadow = true;
    cfg.frame.caption = "Patagonia";
    cfg.panes[0].photoId = "ps-doc-10";

    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "portrait.psd",
      width: 2000,
      height: 2500,
      previewUrl: "",
      psDocumentId: 10,
    };

    await runPhotoshopBuild(cfg, [asset]);

    expect(
      state.calls.some(
        (c) =>
          c._obj === "set" &&
          Boolean((c.to as Record<string, unknown> | undefined)?.dropShadow)
      )
    ).toBe(true);
    expect(
      state.calls.some(
        (c) =>
          c._obj === "set" &&
          Boolean((c.to as Record<string, unknown> | undefined)?.innerShadow)
      )
    ).toBe(true);
    expect(
      state.calls.some(
        (c) =>
          c._obj === "make" &&
          (c.using as Record<string, unknown> | undefined)?.textKey ===
            "PATAGONIA"
      )
    ).toBe(true);
  });

  it("renders independent per-pane captions on multi-photo paper-card layouts", async () => {
    const state: MockState = {
      docs: [{ id: 10, title: "roll.psd", width: 3000, height: 2000 }],
      activeDoc: { id: 10, title: "roll.psd", width: 3000, height: 2000 },
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.template = "diptych-col";
    cfg.frame.style = "polaroid-600";
    cfg.panes[0].photoId = "ps-doc-10";
    cfg.panes[1].photoId = "ps-doc-10";
    cfg.panes[0].caption = "ROLL 01";
    cfg.panes[1].caption = "ROLL 02";

    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "roll.psd",
      width: 3000,
      height: 2000,
      previewUrl: "",
      psDocumentId: 10,
    };

    await runPhotoshopBuild(cfg, [asset]);

    const textKeys = state.calls
      .filter(
        (c) =>
          c._obj === "make" &&
          (c.using as Record<string, unknown> | undefined)?._obj === "textLayer"
      )
      .map((c) => (c.using as Record<string, unknown>).textKey);

    expect(textKeys).toEqual(["ROLL 01", "ROLL 02"]);
  });

  it("punches sprocket cutouts and omits dropShadow for 35mm film strip frames", async () => {
    const state: MockState = {
      docs: [{ id: 10, title: "street.psd", width: 3000, height: 2000 }],
      activeDoc: { id: 10, title: "street.psd", width: 3000, height: 2000 },
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.exportConfig.mode = "psd";
    cfg.frame.style = "film-35mm";
    cfg.frame.showShadow = true;
    cfg.panes[0].photoId = "ps-doc-10";

    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "street.psd",
      width: 3000,
      height: 2000,
      previewUrl: "",
      psDocumentId: 10,
    };

    await runPhotoshopBuild(cfg, [asset]);

    expect(state.calls.filter((c) => c._obj === "subtractFrom").length).toBeGreaterThanOrEqual(
      16
    );
    expect(
      state.calls.some(
        (c) =>
          c._obj === "set" &&
          Boolean((c.to as Record<string, unknown> | undefined)?.dropShadow)
      )
    ).toBe(false);
  });

  it("adds vertical Photoshop slide guides for layered PSD carousels", async () => {
    const state: MockState = {
      docs: [{ id: 10, title: "pano.psd", width: 4000, height: 2000 }],
      activeDoc: { id: 10, title: "pano.psd", width: 4000, height: 2000 },
      calls: [],
      nextDocId: 11,
    };
    installMockUxp(state);

    const cfg = createDefaultConfig();
    cfg.aspectRatio = "4:5";
    cfg.carouselSlides = 3;
    cfg.exportConfig.mode = "psd";
    cfg.panes[0].photoId = "ps-doc-10";

    const asset: PhotoAsset = {
      id: "ps-doc-10",
      name: "pano.psd",
      width: 4000,
      height: 2000,
      previewUrl: "",
      psDocumentId: 10,
    };

    const result = await runPhotoshopBuild(cfg, [asset]);
    expect(result.outcome).toBe("created-psd");
    expect(result.width).toBe(3240);
    expect(result.height).toBe(1350);

    const guidePositions = state.calls
      .filter(
        (c) =>
          c._obj === "make" &&
          (c.new as { _obj?: string } | undefined)?._obj === "good"
      )
      .map((c) => (c.new as { position: { _value: number } }).position._value);
    expect(guidePositions).toEqual([1080, 2160]);
  });
});
