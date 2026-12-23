import {
  findMissingAssignedPanes,
  resolvePaneSourceId,
} from "../engine/assignments";
import { computePaneFrameGeometry, resolvePaneCaption } from "../engine/frames";
import {
  buildCarouselSlideFileName,
  computeCarouselSlideRects,
  computeImagePlacement,
  computeLayout,
} from "../engine/layout";
import type { LayoutConfig, PhotoAsset, Rect } from "../engine/types";
import {
  assertBatchPlayResults,
  buildAddVerticalGuideDescriptor,
  buildCaptionTextLayerDescriptors,
  buildCardDropShadowDescriptor,
  buildCloseWithoutSavingDescriptor,
  buildConvertToSrgbDescriptor,
  buildCropRectDescriptor,
  buildDuplicateMergedDocDescriptor,
  buildDuplicateMergedDocumentDescriptor,
  buildGetActiveLayerBoundsDescriptor,
  buildGrainDescriptors,
  buildJpegSaveDescriptor,
  buildLayerGroupDescriptor,
  buildLayerTransformDescriptors,
  buildNewDocumentDescriptor,
  buildPaneLayerEffectsDescriptor,
  buildRevealSelectionMaskDescriptor,
  buildSelectLayerByNameDescriptor,
  buildSelectRectDescriptor,
  buildSolidColorLayerDescriptor,
  buildSubtractRectSelectionDescriptor,
  type ActionDescriptor,
} from "./descriptors";
import {
  fetchPhotoshopDocumentThumbnails,
  readUxpFilePreviewUrl,
  type UxpImagingModule,
} from "./thumbnails";

export interface UxpPsModule {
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
  imaging?: UxpImagingModule;
}

export class UnavailablePhotosError extends Error {
  constructor(readonly panes: number[]) {
    super(`Assigned photo is no longer available for pane(s): ${panes.join(", ")}. Refresh open documents or reassign.`);
  }
}

export interface PsDocument {
  id: number;
  title: string;
  width: number;
  height: number;
  layers?: Array<{
    id: number;
    duplicate: (destination: PsDocument) => Promise<{ id: number }>;
  }>;
}

export interface UxpModule {
  storage: {
    formats?: {
      binary?: unknown;
    };
    localFileSystem: {
      getFileForOpening: (options: {
        allowMultiple?: boolean;
        types?: string[];
      }) => Promise<UxpFileEntry | UxpFileEntry[] | null>;
      getFileForSaving: (
        suggestedName: string,
        options?: { types?: string[] }
      ) => Promise<UxpFileEntry | null>;
      getFolder?: () => Promise<UxpFolderEntry | null>;
      createSessionToken: (entry: UxpFileEntry) => string;
    };
  };
  shell?: {
    openExternal?: (url: string, developerText: string) => Promise<string>;
  };
}

export interface UxpFolderEntry {
  createFile: (
    name: string,
    options?: { overwrite?: boolean }
  ) => Promise<UxpFileEntry>;
}

export interface UxpFileEntry {
  name: string;
  nativePath: string;
  isFile: boolean;
  read?: (options?: { format?: unknown }) => Promise<ArrayBuffer | string>;
}

export type PhotoshopBuildOutcome =
  | {
      outcome: "cancelled";
      width: number;
      height: number;
    }
  | {
      outcome: "exported-jpeg" | "exported-srgb-jpeg" | "created-psd";
      width: number;
      height: number;
      slideCount?: number;
    };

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

export async function openExternalUrl(url: string, developerText: string): Promise<void> {
  if (isUxpEnvironment()) {
    const shell = getUxp().shell;
    if (!shell?.openExternal) throw new Error("External links are unavailable in this host.");
    const result = await shell.openExternal(url, developerText);
    if (result) throw new Error(result);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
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

export async function loadPhotoshopDocumentThumbnails(
  assets: readonly PhotoAsset[]
): Promise<Map<string, string>> {
  const byAssetId = new Map<string, string>();
  if (!isUxpEnvironment()) return byAssetId;

  const docAssets = assets.filter((a) => a.psDocumentId != null);
  if (docAssets.length === 0) return byAssetId;

  const ps = getPhotoshop();
  const docsById = new Map(ps.app.documents.map((d) => [d.id, d]));
  const targetDocs: PsDocument[] = [];
  for (const asset of docAssets) {
    const doc = docsById.get(asset.psDocumentId!);
    if (doc) targetDocs.push(doc);
  }
  if (targetDocs.length === 0) return byAssetId;

  const byDocId = await fetchPhotoshopDocumentThumbnails(ps, targetDocs);
  for (const asset of docAssets) {
    const url = byDocId.get(asset.psDocumentId!);
    if (url) byAssetId.set(asset.id, url);
  }
  return byAssetId;
}

export async function pickUxpLocalPhotos(): Promise<PhotoAsset[]> {
  if (!isUxpEnvironment()) return [];
  const uxp = getUxp();
  const result = await uxp.storage.localFileSystem.getFileForOpening({
    allowMultiple: true,
    types: ["jpg", "jpeg", "png", "tif", "tiff", "psd", "webp"],
  });
  if (!result) return [];
  const entries = Array.isArray(result) ? result : [result];
  const binaryFormat = uxp.storage.formats?.binary;
  const stamp = Date.now();
  return Promise.all(
    entries.map(async (entry, idx) => ({
      id: `uxp-file-${stamp}-${idx}`,
      name: entry.name,
      width: 0,
      height: 0,
      previewUrl: await readUxpFilePreviewUrl(entry, binaryFormat),
      nativePath: entry.nativePath,
      uxpFileEntry: entry,
    }))
  );
}

type BatchPlayRunner = (
  descriptors: ActionDescriptor[],
  stepName: string
) => Promise<Record<string, unknown>[]>;

function extractUnitNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (
    value &&
    typeof value === "object" &&
    typeof (value as { _value?: unknown })._value === "number"
  ) {
    return (value as { _value: number })._value;
  }
  return null;
}

function parseBoundsResult(
  result: Record<string, unknown> | undefined
): { width: number; height: number; centerX: number; centerY: number } | null {
  const bounds = result?.boundsNoEffects as Record<string, unknown> | undefined;
  if (!bounds || typeof bounds !== "object") return null;
  const left = extractUnitNumber(bounds.left);
  const top = extractUnitNumber(bounds.top);
  const right = extractUnitNumber(bounds.right);
  const bottom = extractUnitNumber(bounds.bottom);
  if (left == null || top == null || right == null || bottom == null) {
    return null;
  }
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  return {
    width,
    height,
    centerX: left + width / 2,
    centerY: top + height / 2,
  };
}

async function placeAssetIntoWorkingDoc(
  ps: UxpPsModule,
  uxp: UxpModule,
  bp: BatchPlayRunner,
  asset: PhotoAsset,
  workingDocId: number
): Promise<void> {
  if (asset.psDocumentId != null) {
    // Duplicate source document merged so the user's original document & selection are NEVER modified
    const preDupIds = new Set(ps.app.documents.map((d) => d.id));
    await bp(
      [buildDuplicateMergedDocDescriptor(asset.psDocumentId)],
      "Duplicate source document"
    );
    const dupDoc = ps.app.activeDocument;
    if (!dupDoc || preDupIds.has(dupDoc.id)) {
      throw new Error(
        `Failed to duplicate source document "${asset.name}" safely.`
      );
    }

    let layerId: number;
    let transferFailed = false;
    try {
      const mergedLayer = dupDoc.layers?.[0];
      const workingDoc = ps.app.documents.find((doc) => doc.id === workingDocId);
      if (!mergedLayer || !workingDoc) throw new Error("Cannot transfer the merged source layer.");
      layerId = (await mergedLayer.duplicate(workingDoc)).id;
    } catch (err) {
      transferFailed = true;
      throw err;
    } finally {
      try {
        await bp(
          [buildCloseWithoutSavingDescriptor(dupDoc.id)],
          "Close temporary duplicate document"
        );
      } catch (closeErr) {
        if (!transferFailed) throw closeErr;
      }
    }
    await bp(
      [
        { _obj: "select", _target: [{ _ref: "document", _id: workingDocId }] },
        { _obj: "select", _target: [{ _ref: "layer", _id: layerId }], makeVisible: true },
        { _obj: "newPlacedLayer" },
      ],
      "Convert transferred layer to a Smart Object"
    );
  } else if (asset.uxpFileEntry || asset.nativePath) {
    const filePath = asset.uxpFileEntry
      ? uxp.storage.localFileSystem.createSessionToken(
          asset.uxpFileEntry as UxpFileEntry
        )
      : asset.nativePath!;

    await bp(
      [
        { _obj: "select", _target: [{ _ref: "document", _id: workingDocId }] },
        {
          _obj: "placeEvent",
          null: { _path: filePath, _kind: "local" },
          freeTransformCenterState: {
            _enum: "quadCenterState",
            _value: "QCSAverage",
          },
        },
      ],
      `Place local file "${asset.name}"`
    );
  }
}

async function buildPaneLayer(
  ps: UxpPsModule,
  uxp: UxpModule,
  bp: BatchPlayRunner,
  paneIndex: number,
  paneRect: Rect,
  asset: PhotoAsset,
  config: LayoutConfig,
  canvasWidth: number,
  canvasHeight: number,
  keylinePx: number,
  workingDocId: number
): Promise<void> {
  const paneState = config.panes[paneIndex] ?? config.panes[0];
  const frameGeom = computePaneFrameGeometry(
    paneRect,
    config.frame?.style ?? "gallery",
    Boolean(config.frame?.rotated),
    config.template === "single" ? canvasWidth : undefined
  );
  const targetPhotoRect = frameGeom.photoRect;

  await bp(
    [buildSelectLayerByNameDescriptor("Photos")],
    "Select Photos group"
  );

  // For instant/film frames, create the non-destructive card layer masked to cardRect
  // (with punched-out sprocket cutouts for film strips and soft dropShadow for paper cards)
  if (frameGeom.styleId !== "gallery") {
    const cardSteps: ActionDescriptor[] = [
      buildSolidColorLayerDescriptor(
        `Frame ${paneIndex + 1} · ${frameGeom.styleId}`,
        frameGeom.paperColor
      ),
      buildSelectRectDescriptor(frameGeom.cardRect),
      ...frameGeom.sprockets.map(buildSubtractRectSelectionDescriptor),
      buildRevealSelectionMaskDescriptor(),
    ];
    if (frameGeom.hasDropShadow && config.frame.showShadow) {
      cardSteps.push(buildCardDropShadowDescriptor(frameGeom.cardRect.width));
    }
    await bp(
      cardSteps,
      `Create ${frameGeom.styleId} card for Pane ${paneIndex + 1}`
    );
  }

  await placeAssetIntoWorkingDoc(ps, uxp, bp, asset, workingDocId);

  const boundsResults = await bp(
    [buildGetActiveLayerBoundsDescriptor()],
    "Read placed layer bounds"
  );
  const measured = parseBoundsResult(boundsResults[0]);

  const layerW = measured?.width ?? (asset.width > 0 ? asset.width : canvasWidth);
  const layerH =
    measured?.height ?? (asset.height > 0 ? asset.height : canvasHeight);
  const currentCenterX = measured?.centerX ?? canvasWidth / 2;
  const currentCenterY = measured?.centerY ?? canvasHeight / 2;

  const placement = computeImagePlacement(
    targetPhotoRect,
    layerW,
    layerH,
    paneState.fitMode,
    paneState.zoom,
    paneState.panX,
    paneState.panY
  );

  const targetCenterX = placement.drawRect.x + placement.drawRect.width / 2;
  const targetCenterY = placement.drawRect.y + placement.drawRect.height / 2;
  const offsetX = targetCenterX - currentCenterX;
  const offsetY = targetCenterY - currentCenterY;

  await bp(
    [
      ...buildLayerTransformDescriptors(
        `Pane ${paneIndex + 1} · ${asset.name}`,
        offsetX,
        offsetY,
        placement.scale * 100
      ),
      buildSelectRectDescriptor(targetPhotoRect),
      buildRevealSelectionMaskDescriptor(),
    ],
    `Transform and mask Pane ${paneIndex + 1}`
  );

  const paneEffects = buildPaneLayerEffectsDescriptor({
    keylinePx: frameGeom.family === "gallery"
      ? Math.min(keylinePx, Math.floor(Math.min(targetPhotoRect.width, targetPhotoRect.height) / 2))
      : 0,
    keylineColor: config.passePartout.keylineColor,
    recessedAperture: frameGeom.hasInnerShadow,
    photoWidthPx: targetPhotoRect.width,
  });
  if (paneEffects) {
    await bp([paneEffects], `Apply layer effects to Pane ${paneIndex + 1}`);
  }

  if (config.grain.target === "photos") {
    const grainSteps = buildGrainDescriptors(config.grain, null);
    if (grainSteps.length) await bp(grainSteps, `Apply grain to Pane ${paneIndex + 1}`);
  }

  const paneCaption = resolvePaneCaption(paneState, config.frame.caption);
  if (frameGeom.family === "paper-card" && paneCaption.trim()) {
    const captionSteps = buildCaptionTextLayerDescriptors(
      paneCaption,
      frameGeom.chinRect,
      canvasWidth,
      canvasHeight,
      frameGeom.effectiveRotated
    );
    if (captionSteps.length > 0) {
      await bp(captionSteps, `Add caption to Pane ${paneIndex + 1}`);
    }
  }
}

export async function runPhotoshopBuild(
  config: LayoutConfig,
  photos: PhotoAsset[]
): Promise<PhotoshopBuildOutcome> {
  const ps = getPhotoshop();
  const uxp = getUxp();
  const layout = computeLayout(config);
  const validateSources = () => {
    const openIds = new Set(ps.app.documents.map((doc) => doc.id));
    const available = photos.filter((p) =>
      p.psDocumentId != null ? openIds.has(p.psDocumentId) : Boolean(p.uxpFileEntry || p.nativePath)
    );
    const missingPanes = findMissingAssignedPanes(
      config.panes, layout.panes.length, config.sourceMode, available
    );
    if (missingPanes.length > 0) {
      throw new UnavailablePhotosError(missingPanes.map((i) => i + 1));
    }
    return new Map(available.map((p) => [p.id, p]));
  };
  validateSources();

  let saveEntry: UxpFileEntry | null = null;
  let saveFolder: UxpFolderEntry | null = null;
  if (config.exportConfig.mode === "jpeg") {
    if (layout.slideCount > 1) {
      if (typeof uxp.storage.localFileSystem.getFolder !== "function") {
        throw new Error(
          "Folder selection is unavailable in this Photoshop UXP runtime."
        );
      }
      saveFolder = await uxp.storage.localFileSystem.getFolder();
      if (!saveFolder) {
        return {
          outcome: "cancelled",
          width: layout.canvasWidth,
          height: layout.canvasHeight,
        };
      }
    } else {
      const ratioTag = config.aspectRatio.replace(":", "x");
      const suggested = `${config.exportConfig.fileNamePrefix || "ig-export"}_${ratioTag}_${layout.canvasWidth}x${layout.canvasHeight}.jpg`;
      saveEntry = await uxp.storage.localFileSystem.getFileForSaving(
        suggested,
        {
          types: ["jpg"],
        }
      );
      if (!saveEntry) {
        return {
          outcome: "cancelled",
          width: layout.canvasWidth,
          height: layout.canvasHeight,
        };
      }
    }
  }

  await ps.core.executeAsModal(
    async () => {
      const photoMap = validateSources();
      const bp: BatchPlayRunner = async (descriptors, stepName) => {
        const res = await ps.action.batchPlay(descriptors, {
          synchronousExecution: true,
        });
        return assertBatchPlayResults(res, stepName);
      };

      const existingDocIds = new Set(ps.app.documents.map((d) => d.id));

      await bp(
        [
          buildNewDocumentDescriptor(
            layout.canvasWidth,
            layout.canvasHeight,
            config.exportConfig.convertToSrgb
          ),
        ],
        "Create working document"
      );

      const workingDoc = ps.app.activeDocument;
      if (!workingDoc || existingDocIds.has(workingDoc.id)) {
        throw new Error(
          "Failed to create a new working document; original documents were not modified."
        );
      }

      const workingDocId = workingDoc.id;
      let closedWorkingDoc = false;

      try {
        await bp(
          [
            buildSolidColorLayerDescriptor(
              "Passe-Partout Background",
              config.backgroundColor
            ),
            buildLayerGroupDescriptor("Photos"),
          ],
          "Create background and Photos group"
        );

        for (let i = 0; i < layout.panes.length; i++) {
          const sourceId = resolvePaneSourceId(
            config.panes,
            i,
            config.sourceMode
          );
          const asset = sourceId ? photoMap.get(sourceId) : undefined;
          if (!asset) continue;

          await buildPaneLayer(
            ps,
            uxp,
            bp,
            i,
            layout.panes[i],
            asset,
            config,
            layout.canvasWidth,
            layout.canvasHeight,
            layout.keylinePx,
            workingDocId
          );
        }

        const grainSteps = config.grain.target === "canvas"
          ? buildGrainDescriptors(config.grain)
          : [];
        if (grainSteps.length > 0) {
          await bp(grainSteps, "Apply non-destructive film grain");
        }

        if (config.exportConfig.mode === "jpeg" && layout.slideCount > 1 && saveFolder) {
          if (config.exportConfig.convertToSrgb) {
            await bp(
              [buildConvertToSrgbDescriptor(workingDocId)],
              "Convert working document to sRGB"
            );
          }
          const slideRects = computeCarouselSlideRects(layout);
          for (let i = 0; i < slideRects.length; i++) {
            const slideName = buildCarouselSlideFileName(
              config.exportConfig.fileNamePrefix,
              config.aspectRatio,
              i,
              slideRects.length
            );
            const slideFile = await saveFolder.createFile(slideName, {
              overwrite: true,
            });
            const token =
              uxp.storage.localFileSystem.createSessionToken(slideFile);
            await bp(
              [
                buildDuplicateMergedDocumentDescriptor(slideName),
                buildCropRectDescriptor(slideRects[i]),
                buildJpegSaveDescriptor(
                  token,
                  config.exportConfig.jpegQuality,
                  config.exportConfig.convertToSrgb
                ),
                buildCloseWithoutSavingDescriptor(),
              ],
              `Save carousel slide ${i + 1} of ${slideRects.length}`
            );
          }
          await bp(
            [buildCloseWithoutSavingDescriptor(workingDocId)],
            "Close panoramic working document"
          );
          closedWorkingDoc = true;
        } else if (config.exportConfig.mode === "jpeg" && saveEntry) {
          if (config.exportConfig.convertToSrgb) {
            await bp(
              [buildConvertToSrgbDescriptor(workingDocId)],
              "Convert working document to sRGB"
            );
          }
          const token =
            uxp.storage.localFileSystem.createSessionToken(saveEntry);
          await bp(
            [
              buildJpegSaveDescriptor(
                token,
                config.exportConfig.jpegQuality,
                config.exportConfig.convertToSrgb
              ),
              buildCloseWithoutSavingDescriptor(workingDocId),
            ],
            "Save JPEG and close working document"
          );
          closedWorkingDoc = true;
        } else if (config.exportConfig.mode === "psd" && layout.slideCount > 1) {
          const guideDescriptors = [];
          for (let i = 1; i < layout.slideCount; i++) {
            guideDescriptors.push(
              buildAddVerticalGuideDescriptor(i * layout.slideWidth)
            );
          }
          await bp(guideDescriptors, "Add carousel slide vertical guides");
        }
      } catch (err) {
        if (!closedWorkingDoc) {
          try {
            const closeRes = await ps.action.batchPlay(
              [buildCloseWithoutSavingDescriptor(workingDocId)],
              { synchronousExecution: true }
            );
            assertBatchPlayResults(closeRes, "Close failed working document");
          } catch {
            // Best-effort cleanup of the verified working doc without masking primary error
          }
        }
        throw err;
      }
    },
    { commandName: "Borde Export" }
  );

  if (config.exportConfig.mode === "jpeg") {
    return {
      outcome: config.exportConfig.convertToSrgb
        ? "exported-srgb-jpeg"
        : "exported-jpeg",
      width: layout.slideCount > 1 ? layout.slideWidth : layout.canvasWidth,
      height: layout.canvasHeight,
      slideCount: layout.slideCount,
    };
  }

  return {
    outcome: "created-psd",
    width: layout.canvasWidth,
    height: layout.canvasHeight,
    slideCount: layout.slideCount,
  };
}
