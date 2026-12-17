import { computeImagePlacement, computeLayout } from "../engine/layout";
import type { LayoutConfig, PhotoAsset, Rect } from "../engine/types";
import {
  buildCloseWithoutSavingDescriptor,
  buildConvertToSrgbDescriptor,
  buildGrainDescriptors,
  buildJpegSaveDescriptor,
  buildKeylineEffectDescriptor,
  buildLayerGroupDescriptor,
  buildLayerTransformDescriptors,
  buildNewDocumentDescriptor,
  buildRevealSelectionMaskDescriptor,
  buildSelectRectDescriptor,
  buildSolidColorLayerDescriptor,
  type ActionDescriptor,
} from "./descriptors";

interface UxpPsModule {
  app: {
    activeDocument: PsDocument | null;
    documents: PsDocument[];
  };
  core: {
    executeAsModal: (
      fn: () => Promise<void>,
      options: { commandName: string }
    ) => Promise<void>;
  };
  action: {
    batchPlay: (
      descriptors: ActionDescriptor[],
      options?: Record<string, unknown>
    ) => Promise<Record<string, unknown>[]>;
  };
}

interface PsDocument {
  id: number;
  title: string;
  width: number;
  height: number;
}

interface UxpModule {
  storage: {
    localFileSystem: {
      getFileForOpening: (options: {
        allowMultiple?: boolean;
        types?: string[];
      }) => Promise<UxpFileEntry | UxpFileEntry[] | null>;
      getFileForSaving: (
        suggestedName: string,
        options?: { types?: string[] }
      ) => Promise<UxpFileEntry | null>;
      createSessionToken: (entry: UxpFileEntry) => string;
    };
  };
}

interface UxpFileEntry {
  name: string;
  nativePath: string;
  isFile: boolean;
}

function getUxpRequire(): ((id: string) => unknown) | null {
  const g = globalThis as unknown as { require?: (id: string) => unknown };
  return typeof g.require === "function" ? g.require : null;
}

export function isUxpEnvironment(): boolean {
  const req = getUxpRequire();
  if (!req) return false;
  try {
    const ps = req("photoshop") as UxpPsModule | undefined;
    return Boolean(ps && ps.app && ps.action);
  } catch {
    return false;
  }
}

function getPhotoshop(): UxpPsModule {
  const req = getUxpRequire();
  if (!req) throw new Error("Photoshop UXP runtime is not available.");
  return req("photoshop") as UxpPsModule;
}

function getUxp(): UxpModule {
  const req = getUxpRequire();
  if (!req) throw new Error("UXP runtime is not available.");
  return req("uxp") as UxpModule;
}

export function listOpenPhotoshopDocuments(): PhotoAsset[] {
  if (!isUxpEnvironment()) return [];
  return getPhotoshop().app.documents.map((doc) => ({
    id: `ps-doc-${doc.id}`,
    name: doc.title,
    width: doc.width,
    height: doc.height,
    previewUrl: "",
    psDocumentId: doc.id,
  }));
}

export async function pickUxpLocalPhotos(): Promise<PhotoAsset[]> {
  if (!isUxpEnvironment()) return [];
  const result = await getUxp().storage.localFileSystem.getFileForOpening({
    allowMultiple: true,
    types: ["jpg", "jpeg", "png", "tif", "tiff", "psd", "webp"],
  });
  if (!result) return [];
  const entries = Array.isArray(result) ? result : [result];
  return entries.map((entry, idx) => ({
    id: `uxp-file-${Date.now()}-${idx}`,
    name: entry.name,
    width: 2000,
    height: 2000,
    previewUrl: "",
    nativePath: entry.nativePath,
  }));
}

async function placeAssetIntoWorkingDoc(
  bp: (descriptors: ActionDescriptor[]) => Promise<unknown>,
  asset: PhotoAsset,
  workingDocId: number
) {
  if (asset.psDocumentId != null) {
    await bp([
      { _obj: "select", _target: [{ _ref: "document", _id: asset.psDocumentId }] },
      {
        _obj: "set",
        _target: [{ _ref: "channel", _property: "selection" }],
        to: { _enum: "ordinal", _value: "allEnum" },
      },
      { _obj: "copyMerged" },
      {
        _obj: "set",
        _target: [{ _ref: "channel", _property: "selection" }],
        to: { _enum: "ordinal", _value: "none" },
      },
      { _obj: "select", _target: [{ _ref: "document", _id: workingDocId }] },
      { _obj: "paste" },
      { _obj: "newPlacedLayer" },
    ]);
  } else if (asset.nativePath) {
    await bp([
      {
        _obj: "placeEvent",
        null: { _path: asset.nativePath, _kind: "local" },
        freeTransformCenterState: {
          _enum: "quadCenterState",
          _value: "QCSAverage",
        },
      },
    ]);
  }
}

async function buildPaneLayer(
  bp: (descriptors: ActionDescriptor[]) => Promise<unknown>,
  paneIndex: number,
  paneRect: Rect,
  asset: PhotoAsset,
  config: LayoutConfig,
  canvasWidth: number,
  canvasHeight: number,
  keylinePx: number,
  workingDocId: number
) {
  const paneState = config.panes[paneIndex] ?? config.panes[0];
  await placeAssetIntoWorkingDoc(bp, asset, workingDocId);

  const placement = computeImagePlacement(
    paneRect,
    asset.width,
    asset.height,
    paneState.fitMode,
    paneState.zoom,
    paneState.panX,
    paneState.panY
  );

  const offsetX =
    placement.drawRect.x + placement.drawRect.width / 2 - canvasWidth / 2;
  const offsetY =
    placement.drawRect.y + placement.drawRect.height / 2 - canvasHeight / 2;

  await bp([
    ...buildLayerTransformDescriptors(
      `Pane ${paneIndex + 1} · ${asset.name}`,
      offsetX,
      offsetY,
      placement.scale * 100
    ),
    buildSelectRectDescriptor(paneRect),
    buildRevealSelectionMaskDescriptor(),
  ]);

  if (keylinePx > 0) {
    await bp([
      buildKeylineEffectDescriptor(keylinePx, config.passePartout.keylineColor),
    ]);
  }
}

export async function runPhotoshopBuild(
  config: LayoutConfig,
  photos: PhotoAsset[]
): Promise<{ status: string }> {
  const ps = getPhotoshop();
  const uxp = getUxp();
  const layout = computeLayout(config);
  const photoMap = new Map(photos.map((p) => [p.id, p]));

  let saveEntry: UxpFileEntry | null = null;
  if (config.exportConfig.mode === "jpeg") {
    const ratioTag = config.aspectRatio.replace(":", "x");
    const suggested = `${config.exportConfig.fileNamePrefix || "ig-export"}_${ratioTag}_${layout.canvasWidth}x${layout.canvasHeight}.jpg`;
    saveEntry = await uxp.storage.localFileSystem.getFileForSaving(suggested, {
      types: ["jpg"],
    });
    if (!saveEntry) return { status: "Export cancelled." };
  }

  await ps.core.executeAsModal(
    async () => {
      const bp = (descriptors: ActionDescriptor[]) =>
        ps.action.batchPlay(descriptors, { synchronousExecution: true });

      await bp([
        buildNewDocumentDescriptor(
          layout.canvasWidth,
          layout.canvasHeight,
          config.exportConfig.convertToSrgb
        ),
      ]);

      const workingDoc = ps.app.activeDocument;
      if (!workingDoc) throw new Error("Failed to create working document.");

      await bp([
        buildSolidColorLayerDescriptor(
          "Passe-Partout Background",
          config.backgroundColor
        ),
        buildLayerGroupDescriptor("Photos"),
      ]);

      for (let i = 0; i < layout.panes.length; i++) {
        const sourceId =
          config.sourceMode === "single"
            ? config.panes[0]?.photoId
            : config.panes[i]?.photoId;
        const asset = sourceId ? photoMap.get(sourceId) : undefined;
        if (!asset) continue;

        await buildPaneLayer(
          bp,
          i,
          layout.panes[i],
          asset,
          config,
          layout.canvasWidth,
          layout.canvasHeight,
          layout.keylinePx,
          workingDoc.id
        );
      }

      const grainSteps = buildGrainDescriptors(config.grain);
      if (grainSteps.length > 0) {
        await bp(grainSteps);
      }

      if (config.exportConfig.mode === "jpeg" && saveEntry) {
        if (config.exportConfig.convertToSrgb) {
          await bp([buildConvertToSrgbDescriptor()]);
        }
        const token = uxp.storage.localFileSystem.createSessionToken(saveEntry);
        await bp([
          buildJpegSaveDescriptor(
            token,
            config.exportConfig.jpegQuality,
            config.exportConfig.convertToSrgb
          ),
          buildCloseWithoutSavingDescriptor(),
        ]);
      }
    },
    { commandName: "IG Frame Studio Export" }
  );

  return {
    status:
      config.exportConfig.mode === "jpeg"
        ? `Exported sRGB JPEG (${layout.canvasWidth}×${layout.canvasHeight})`
        : `Created layered PSD (${layout.canvasWidth}×${layout.canvasHeight})`,
  };
}
