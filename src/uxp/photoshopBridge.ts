import { computeImagePlacement, computeLayout } from "../engine/layout";
import type { LayoutConfig, PhotoAsset, Rect } from "../engine/types";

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
      descriptors: Record<string, unknown>[],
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

export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function listOpenPhotoshopDocuments(): PhotoAsset[] {
  if (!isUxpEnvironment()) return [];
  const ps = getPhotoshop();
  return ps.app.documents.map((doc) => ({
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
  const uxp = getUxp();
  const result = await uxp.storage.localFileSystem.getFileForOpening({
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

function rgbColorDescriptor(hex: string) {
  const { r, g, b } = parseHexColor(hex);
  return {
    _obj: "RGBColor",
    red: r,
    grain: g,
    blue: b,
  };
}

function selectRectDescriptor(rect: Rect) {
  return {
    _obj: "set",
    _target: [{ _ref: "channel", _property: "selection" }],
    to: {
      _obj: "rectangle",
      top: { _unit: "pixelsUnit", _value: rect.y },
      left: { _unit: "pixelsUnit", _value: rect.x },
      bottom: { _unit: "pixelsUnit", _value: rect.y + rect.height },
      right: { _unit: "pixelsUnit", _value: rect.x + rect.width },
    },
  };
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
    if (!saveEntry) {
      return { status: "Export cancelled." };
    }
  }

  await ps.core.executeAsModal(
    async () => {
      const bp = (descriptors: Record<string, unknown>[]) =>
        ps.action.batchPlay(descriptors, { synchronousExecution: true });

      // 1. Create new working document (original documents stay untouched)
      await bp([
        {
          _obj: "make",
          new: {
            _obj: "document",
            name: `IG Frame Studio (${layout.canvasWidth}x${layout.canvasHeight})`,
            mode: { _class: "RGBColorMode" },
            width: { _unit: "pixelsUnit", _value: layout.canvasWidth },
            height: { _unit: "pixelsUnit", _value: layout.canvasHeight },
            resolution: { _unit: "densityUnit", _value: 72 },
            depth: 8,
            fill: { _enum: "fill", _value: "white" },
            profile: config.exportConfig.convertToSrgb
              ? "sRGB IEC61966-2.1"
              : undefined,
          },
        },
      ]);

      const workingDoc = ps.app.activeDocument;
      if (!workingDoc) throw new Error("Failed to create working document.");

      // 2. Create solid color fill for background / passe-partout
      await bp([
        {
          _obj: "make",
          _target: [{ _ref: "contentLayer" }],
          using: {
            _obj: "contentLayer",
            name: "Passe-Partout Background",
            type: {
              _obj: "solidColorLayer",
              color: rgbColorDescriptor(config.backgroundColor),
            },
          },
        },
      ]);

      // 3. Create Photos group
      await bp([
        {
          _obj: "make",
          _target: [{ _ref: "layerSection" }],
          using: { _obj: "layerSection", name: "Photos" },
        },
      ]);

      // 4. Populate each pane
      for (let i = 0; i < layout.panes.length; i++) {
        const paneRect = layout.panes[i];
        const paneState = config.panes[i] ?? config.panes[0];
        const sourceId =
          config.sourceMode === "single"
            ? config.panes[0]?.photoId
            : paneState?.photoId;
        const asset = sourceId ? photoMap.get(sourceId) : undefined;
        if (!asset) continue;

        if (asset.psDocumentId != null) {
          // Copy merged from open Photoshop document without modifying it
          await bp([
            {
              _obj: "select",
              _target: [{ _ref: "document", _id: asset.psDocumentId }],
            },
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
            {
              _obj: "select",
              _target: [{ _ref: "document", _id: workingDoc.id }],
            },
            { _obj: "paste" },
            { _obj: "newPlacedLayer" },
          ]);
        } else if (asset.nativePath) {
          // Local file placement via Smart Object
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

        // Transform Smart Object to match computeImagePlacement
        const placement = computeImagePlacement(
          paneRect,
          asset.width,
          asset.height,
          paneState.fitMode,
          paneState.zoom,
          paneState.panX,
          paneState.panY
        );

        const targetCenterX =
          placement.drawRect.x + placement.drawRect.width / 2;
        const targetCenterY =
          placement.drawRect.y + placement.drawRect.height / 2;
        const docCenterX = layout.canvasWidth / 2;
        const docCenterY = layout.canvasHeight / 2;
        const scalePercent = placement.scale * 100;

        await bp([
          {
            _obj: "set",
            _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }],
            to: { _obj: "layer", name: `Pane ${i + 1} · ${asset.name}` },
          },
          {
            _obj: "transform",
            _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }],
            freeTransformCenterState: {
              _enum: "quadCenterState",
              _value: "QCSAverage",
            },
            offset: {
              _obj: "offset",
              horizontal: {
                _unit: "pixelsUnit",
                _value: targetCenterX - docCenterX,
              },
              vertical: {
                _unit: "pixelsUnit",
                _value: targetCenterY - docCenterY,
              },
            },
            width: { _unit: "percentUnit", _value: scalePercent },
            height: { _unit: "percentUnit", _value: scalePercent },
            interfaceIconFrameDimmed: {
              _enum: "interpolationType",
              _value: "bicubicAutomatic",
            },
          },
          // Add non-destructive rectangular layer mask for the pane
          selectRectDescriptor(paneRect),
          {
            _obj: "make",
            new: { _class: "channel" },
            at: { _ref: "channel", _enum: "channel", _value: "mask" },
            using: { _enum: "userMaskEnabled", _value: "revealSelection" },
          },
        ]);

        // Optional inner keyline border via Stroke layer effect
        if (layout.keylinePx > 0) {
          await bp([
            {
              _obj: "set",
              _target: [
                { _ref: "property", _property: "layerEffects" },
                { _ref: "layer", _enum: "ordinal", _value: "targetEnum" },
              ],
              to: {
                _obj: "layerEffects",
                frameFX: {
                  _obj: "frameFX",
                  enabled: true,
                  style: { _enum: "frameStyle", _value: "insetFrame" },
                  paintType: { _enum: "frameFill", _value: "solidColor" },
                  mode: { _enum: "blendMode", _value: "normal" },
                  opacity: { _unit: "percentUnit", _value: 100 },
                  size: { _unit: "pixelsUnit", _value: layout.keylinePx },
                  color: rgbColorDescriptor(config.passePartout.keylineColor),
                },
              },
            },
          ]);
        }
      }

      // 5. Non-destructive Film Grain layer
      if (config.grain.amount > 0) {
        const noiseValue = Math.max(
          1,
          Math.min(100, (config.grain.amount * 0.45) * (0.6 + config.grain.roughness / 100))
        );
        const blurRadius = Math.max(0, (config.grain.size - 0.6) * 0.65);

        const grainSteps: Record<string, unknown>[] = [
          {
            _obj: "make",
            _target: [{ _ref: "layer" }],
            using: {
              _obj: "layer",
              name: "Film Grain",
              mode: { _enum: "blendMode", _value: "softLight" },
              opacity: {
                _unit: "percentUnit",
                _value: Math.min(100, Math.round(config.grain.amount * 0.9)),
              },
              fillNeutral: true,
            },
          },
          {
            _obj: "addNoise",
            distribution: { _enum: "distribution", _value: "gaussian" },
            noise: { _unit: "percentUnit", _value: noiseValue },
            monochromatic: config.grain.monochrome,
          },
        ];

        if (blurRadius >= 0.2) {
          grainSteps.push({
            _obj: "gaussianBlur",
            radius: { _unit: "pixelsUnit", _value: blurRadius },
          });
        }

        if (config.grain.target === "photos") {
          grainSteps.push({
            _obj: "groupEvent",
            _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }],
          });
        }

        await bp(grainSteps);
      }

      // 6. Export sRGB JPEG or keep layered PSD open
      if (config.exportConfig.mode === "jpeg" && saveEntry) {
        if (config.exportConfig.convertToSrgb) {
          await bp([
            {
              _obj: "convertToProfile",
              _target: [
                { _ref: "document", _enum: "ordinal", _value: "targetEnum" },
              ],
              to: "sRGB IEC61966-2.1",
              intent: { _enum: "intent", _value: "image" },
              mapBlack: true,
              dither: true,
              flatten: true,
            },
          ]);
        }

        const token = uxp.storage.localFileSystem.createSessionToken(saveEntry);
        const psQuality = Math.max(
          1,
          Math.min(12, Math.round((config.exportConfig.jpegQuality / 100) * 12))
        );

        await bp([
          {
            _obj: "save",
            as: {
              _obj: "JPEG",
              extendedQuality: psQuality,
              matteColor: { _enum: "matteColor", _value: "none" },
            },
            in: { _path: token, _kind: "local" },
            copy: true,
            embedColorProfile: config.exportConfig.convertToSrgb,
          },
          {
            _obj: "close",
            saving: { _enum: "yesNo", _value: "no" },
          },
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
