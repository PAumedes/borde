import { parseHexColor } from "../engine/color";
import { computePhotoshopGrainParams } from "../engine/grain";
import { clamp } from "../engine/layout";
import type { GrainConfig, Rect } from "../engine/types";

export type ActionDescriptor = Record<string, unknown>;

const SRGB_PROFILE_NAME = "sRGB IEC61966-2.1";
const TARGET_LAYER_REF = {
  _ref: "layer",
  _enum: "ordinal",
  _value: "targetEnum",
};

function docRef(docId?: number): ActionDescriptor {
  return docId != null
    ? { _ref: "document", _id: docId }
    : { _ref: "document", _enum: "ordinal", _value: "targetEnum" };
}

/**
 * Inspects batchPlay results and throws if Photoshop returned an error descriptor.
 */
export function assertBatchPlayResults(
  results: unknown,
  stepName: string
): Record<string, unknown>[] {
  if (!Array.isArray(results)) return [];
  const typed = results as Record<string, unknown>[];
  for (const item of typed) {
    if (
      item &&
      typeof item === "object" &&
      (item._obj === "error" || typeof item.message === "string")
    ) {
      const detail =
        typeof item.message === "string"
          ? item.message
          : `Photoshop error code ${String(item.result ?? "unknown")}`;
      throw new Error(`${stepName}: ${detail}`);
    }
  }
  return typed;
}

/**
 * Photoshop ActionDescriptors use "grain" (not "green") for the green channel.
 */
export function buildRgbColorDescriptor(hex: string): ActionDescriptor {
  const { r, g, b } = parseHexColor(hex);
  return {
    _obj: "RGBColor",
    red: r,
    grain: g,
    blue: b,
  };
}

export function buildNewDocumentDescriptor(
  width: number,
  height: number,
  convertToSrgb: boolean
): ActionDescriptor {
  return {
    _obj: "make",
    new: {
      _obj: "document",
      name: `Borde (${width}x${height})`,
      mode: { _class: "RGBColorMode" },
      width: { _unit: "pixelsUnit", _value: width },
      height: { _unit: "pixelsUnit", _value: height },
      resolution: { _unit: "densityUnit", _value: 72 },
      depth: 8,
      fill: { _enum: "fill", _value: "white" },
      profile: convertToSrgb ? SRGB_PROFILE_NAME : undefined,
    },
  };
}

export function buildDuplicateMergedDocDescriptor(
  sourceDocId: number
): ActionDescriptor {
  return {
    _obj: "duplicate",
    _target: [{ _ref: "document", _id: sourceDocId }],
    merged: true,
    name: "Borde Temp Copy",
  };
}

export function buildSolidColorLayerDescriptor(
  name: string,
  hex: string
): ActionDescriptor {
  return {
    _obj: "make",
    _target: [{ _ref: "contentLayer" }],
    using: {
      _obj: "contentLayer",
      name,
      type: {
        _obj: "solidColorLayer",
        color: buildRgbColorDescriptor(hex),
      },
    },
  };
}

export function buildLayerGroupDescriptor(name: string): ActionDescriptor {
  return {
    _obj: "make",
    _target: [{ _ref: "layerSection" }],
    using: { _obj: "layerSection", name },
  };
}

export function buildSelectLayerByNameDescriptor(
  name: string
): ActionDescriptor {
  return {
    _obj: "select",
    _target: [{ _ref: "layer", _name: name }],
    makeVisible: false,
  };
}

export function buildGetActiveLayerBoundsDescriptor(): ActionDescriptor {
  return {
    _obj: "get",
    _target: [{ _property: "boundsNoEffects" }, TARGET_LAYER_REF],
  };
}

function buildRectShapeDescriptor(rect: Rect): ActionDescriptor {
  return {
    _obj: "rectangle",
    top: { _unit: "pixelsUnit", _value: rect.y },
    left: { _unit: "pixelsUnit", _value: rect.x },
    bottom: { _unit: "pixelsUnit", _value: rect.y + rect.height },
    right: { _unit: "pixelsUnit", _value: rect.x + rect.width },
  };
}

export function buildSelectRectDescriptor(rect: Rect): ActionDescriptor {
  return {
    _obj: "set",
    _target: [{ _ref: "channel", _property: "selection" }],
    to: buildRectShapeDescriptor(rect),
  };
}

export function buildSubtractRectSelectionDescriptor(
  rect: Rect
): ActionDescriptor {
  return {
    _obj: "subtractFrom",
    _target: [{ _ref: "channel", _property: "selection" }],
    to: buildRectShapeDescriptor(rect),
  };
}

export function buildRevealSelectionMaskDescriptor(): ActionDescriptor {
  return {
    _obj: "make",
    new: { _class: "channel" },
    at: { _ref: "channel", _enum: "channel", _value: "mask" },
    using: { _enum: "userMaskEnabled", _value: "revealSelection" },
  };
}

export function buildLayerTransformDescriptors(
  layerName: string,
  offsetX: number,
  offsetY: number,
  scalePercent: number
): ActionDescriptor[] {
  return [
    {
      _obj: "set",
      _target: [TARGET_LAYER_REF],
      to: { _obj: "layer", name: layerName },
    },
    {
      _obj: "transform",
      _target: [TARGET_LAYER_REF],
      freeTransformCenterState: {
        _enum: "quadCenterState",
        _value: "QCSAverage",
      },
      offset: {
        _obj: "offset",
        horizontal: { _unit: "pixelsUnit", _value: offsetX },
        vertical: { _unit: "pixelsUnit", _value: offsetY },
      },
      width: { _unit: "percentUnit", _value: scalePercent },
      height: { _unit: "percentUnit", _value: scalePercent },
      interfaceIconFrameDimmed: {
        _enum: "interpolationType",
        _value: "bicubicAutomatic",
      },
    },
  ];
}

export interface PaneLayerEffectsOptions {
  keylinePx: number;
  keylineColor: string;
  recessedAperture: boolean;
  photoWidthPx: number;
}

export function buildPaneLayerEffectsDescriptor(
  options: PaneLayerEffectsOptions
): ActionDescriptor | null {
  const { keylinePx, keylineColor, recessedAperture, photoWidthPx } = options;
  if (keylinePx <= 0 && !recessedAperture) return null;

  const effects: ActionDescriptor = { _obj: "layerEffects" };

  if (keylinePx > 0) {
    effects.frameFX = {
      _obj: "frameFX",
      enabled: true,
      style: { _enum: "frameStyle", _value: "insetFrame" },
      paintType: { _enum: "frameFill", _value: "solidColor" },
      mode: { _enum: "blendMode", _value: "normal" },
      opacity: { _unit: "percentUnit", _value: 100 },
      size: { _unit: "pixelsUnit", _value: keylinePx },
      color: buildRgbColorDescriptor(keylineColor),
    };
  }

  if (recessedAperture) {
    const blurPx = clamp(Math.round(photoWidthPx * 0.012), 3, 18);
    const distancePx = clamp(Math.round(photoWidthPx * 0.005), 1, 8);
    effects.innerShadow = {
      _obj: "innerShadow",
      enabled: true,
      mode: { _enum: "blendMode", _value: "multiply" },
      color: buildRgbColorDescriptor("#14100C"),
      opacity: { _unit: "percentUnit", _value: 34 },
      useGlobalAngle: false,
      localLightingAngle: { _unit: "angleUnit", _value: 125 },
      distance: { _unit: "pixelsUnit", _value: distancePx },
      chokeMatte: { _unit: "pixelsUnit", _value: 0 },
      blur: { _unit: "pixelsUnit", _value: blurPx },
    };
  }

  return {
    _obj: "set",
    _target: [
      { _ref: "property", _property: "layerEffects" },
      TARGET_LAYER_REF,
    ],
    to: effects,
  };
}

export function buildKeylineEffectDescriptor(
  strokePx: number,
  hexColor: string
): ActionDescriptor {
  return buildPaneLayerEffectsDescriptor({
    keylinePx: strokePx,
    keylineColor: hexColor,
    recessedAperture: false,
    photoWidthPx: 0,
  })!;
}

export function buildCardDropShadowDescriptor(
  cardWidthPx: number
): ActionDescriptor {
  const distancePx = clamp(Math.round(cardWidthPx * 0.014), 3, 28);
  const blurPx = clamp(Math.round(cardWidthPx * 0.036), 8, 64);
  return {
    _obj: "set",
    _target: [
      { _ref: "property", _property: "layerEffects" },
      TARGET_LAYER_REF,
    ],
    to: {
      _obj: "layerEffects",
      dropShadow: {
        _obj: "dropShadow",
        enabled: true,
        mode: { _enum: "blendMode", _value: "multiply" },
        color: buildRgbColorDescriptor("#16120E"),
        opacity: { _unit: "percentUnit", _value: 24 },
        useGlobalAngle: false,
        localLightingAngle: { _unit: "angleUnit", _value: 120 },
        distance: { _unit: "pixelsUnit", _value: distancePx },
        chokeMatte: { _unit: "pixelsUnit", _value: 0 },
        blur: { _unit: "pixelsUnit", _value: blurPx },
      },
    },
  };
}

export function buildCaptionTextLayerDescriptors(
  caption: string,
  chinRect: Rect | null,
  canvasWidth: number,
  canvasHeight: number,
  rotated: boolean
): ActionDescriptor[] {
  const text = caption.trim().toUpperCase();
  if (!text || !chinRect || canvasWidth <= 0 || canvasHeight <= 0) return [];

  const minorAxis = rotated ? chinRect.width : chinRect.height;
  const fontSizePt = clamp(Math.round(minorAxis * 0.145), 9, 44);
  const centerX = chinRect.x + chinRect.width / 2;
  const centerY = chinRect.y + chinRect.height / 2;
  const horizontalPct = (centerX / canvasWidth) * 100;
  const verticalPct = (centerY / canvasHeight) * 100;

  const descriptors: ActionDescriptor[] = [
    {
      _obj: "make",
      _target: [{ _ref: "textLayer" }],
      using: {
        _obj: "textLayer",
        textKey: text,
        textClickPoint: {
          _obj: "paint",
          horizontal: { _unit: "percentUnit", _value: horizontalPct },
          vertical: { _unit: "percentUnit", _value: verticalPct },
        },
        textShape: [
          {
            _obj: "textShape",
            char: { _enum: "char", _value: "paint" },
            orientation: { _enum: "orientation", _value: "horizontal" },
          },
        ],
        textStyleRange: [
          {
            _obj: "textStyleRange",
            from: 0,
            to: text.length,
            textStyle: {
              _obj: "textStyle",
              fontPostScriptName: "CourierNewPSMT",
              fontName: "Courier New",
              size: { _unit: "pointsUnit", _value: fontSizePt },
              tracking: 140,
              color: buildRgbColorDescriptor("#34322F"),
            },
          },
        ],
        paragraphStyleRange: [
          {
            _obj: "paragraphStyleRange",
            from: 0,
            to: text.length,
            paragraphStyle: {
              _obj: "paragraphStyle",
              align: { _enum: "alignmentType", _value: "center" },
            },
          },
        ],
      },
    },
    {
      _obj: "set",
      _target: [TARGET_LAYER_REF],
      to: {
        _obj: "layer",
        mode: { _enum: "blendMode", _value: "multiply" },
        opacity: { _unit: "percentUnit", _value: 74 },
      },
    },
  ];

  if (rotated) {
    descriptors.push({
      _obj: "transform",
      _target: [TARGET_LAYER_REF],
      freeTransformCenterState: {
        _enum: "quadCenterState",
        _value: "QCSAverage",
      },
      angle: { _unit: "angleUnit", _value: -90 },
    });
  }

  return descriptors;
}

export function buildGrainDescriptors(
  grain: GrainConfig,
  photosGroupName: string | null = "Photos"
): ActionDescriptor[] {
  const params = computePhotoshopGrainParams(grain);
  if (!params.enabled) return [];

  const steps: ActionDescriptor[] = [];

  if (params.clipToPhotos && photosGroupName) {
    steps.push(buildSelectLayerByNameDescriptor(photosGroupName));
  }

  steps.push(
    {
      _obj: "make",
      _target: [{ _ref: "layer" }],
      using: {
        _obj: "layer",
        name: "Film Grain",
        mode: { _enum: "blendMode", _value: "softLight" },
        opacity: { _unit: "percentUnit", _value: params.opacityPercent },
        fillNeutral: true,
      },
    },
    {
      _obj: "addNoise",
      distribution: { _enum: "distribution", _value: "gaussian" },
      noise: { _unit: "percentUnit", _value: params.noisePercent },
      monochromatic: params.monochrome,
    }
  );

  if (params.blurRadius > 0) {
    steps.push({
      _obj: "gaussianBlur",
      radius: { _unit: "pixelsUnit", _value: params.blurRadius },
    });
  }

  if (params.clipToPhotos) {
    steps.push({
      _obj: "groupEvent",
      _target: [TARGET_LAYER_REF],
    });
  }

  return steps;
}

export function buildConvertToSrgbDescriptor(
  workingDocId?: number
): ActionDescriptor {
  return {
    _obj: "convertToProfile",
    _target: [docRef(workingDocId)],
    to: SRGB_PROFILE_NAME,
    intent: { _enum: "intent", _value: "image" },
    mapBlack: true,
    dither: true,
    flatten: true,
  };
}

export function buildJpegSaveDescriptor(
  sessionToken: string,
  jpegQuality: number,
  embedProfiles: boolean
): ActionDescriptor {
  const psQuality = clamp(Math.round((jpegQuality / 100) * 12), 1, 12);
  return {
    _obj: "save",
    as: {
      _obj: "JPEG",
      extendedQuality: psQuality,
      matteColor: { _enum: "matteColor", _value: "none" },
    },
    in: { _path: sessionToken, _kind: "local" },
    copy: true,
    embedProfiles,
  };
}

export function buildCloseWithoutSavingDescriptor(
  docId?: number
): ActionDescriptor {
  const descriptor: ActionDescriptor = {
    _obj: "close",
    saving: { _enum: "yesNo", _value: "no" },
  };
  if (docId != null) {
    descriptor._target = [{ _ref: "document", _id: docId }];
  }
  return descriptor;
}

export function buildAddVerticalGuideDescriptor(
  positionPx: number
): ActionDescriptor {
  return {
    _obj: "make",
    new: {
      _obj: "good",
      position: { _unit: "pixelsUnit", _value: Math.round(positionPx) },
      orientation: { _enum: "orientation", _value: "vertical" },
      kind: { _enum: "kind", _value: "document" },
    },
    _target: [{ _ref: "good" }],
  };
}

export function buildDuplicateMergedDocumentDescriptor(
  name: string
): ActionDescriptor {
  return {
    _obj: "duplicate",
    _target: [{ _ref: "document", _enum: "ordinal", _value: "first" }],
    name,
    merged: true,
  };
}

export function buildCropRectDescriptor(rect: Rect): ActionDescriptor {
  return {
    _obj: "crop",
    to: {
      _obj: "rectangle",
      top: { _unit: "pixelsUnit", _value: Math.round(rect.y) },
      left: { _unit: "pixelsUnit", _value: Math.round(rect.x) },
      bottom: { _unit: "pixelsUnit", _value: Math.round(rect.y + rect.height) },
      right: { _unit: "pixelsUnit", _value: Math.round(rect.x + rect.width) },
    },
    angle: { _unit: "angleUnit", _value: 0 },
    delete: true,
  };
}
