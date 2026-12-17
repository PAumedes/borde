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
const TARGET_DOC_REF = {
  _ref: "document",
  _enum: "ordinal",
  _value: "targetEnum",
};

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
      name: `IG Frame Studio (${width}x${height})`,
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

export function buildSelectRectDescriptor(rect: Rect): ActionDescriptor {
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

export function buildKeylineEffectDescriptor(
  strokePx: number,
  hexColor: string
): ActionDescriptor {
  return {
    _obj: "set",
    _target: [
      { _ref: "property", _property: "layerEffects" },
      TARGET_LAYER_REF,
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
        size: { _unit: "pixelsUnit", _value: strokePx },
        color: buildRgbColorDescriptor(hexColor),
      },
    },
  };
}

export function buildGrainDescriptors(grain: GrainConfig): ActionDescriptor[] {
  const params = computePhotoshopGrainParams(grain);
  if (!params.enabled) return [];

  const steps: ActionDescriptor[] = [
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
    },
  ];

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

export function buildConvertToSrgbDescriptor(): ActionDescriptor {
  return {
    _obj: "convertToProfile",
    _target: [TARGET_DOC_REF],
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
  embedColorProfile: boolean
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
    embedColorProfile,
  };
}

export function buildCloseWithoutSavingDescriptor(): ActionDescriptor {
  return {
    _obj: "close",
    saving: { _enum: "yesNo", _value: "no" },
  };
}
