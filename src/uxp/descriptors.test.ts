import { describe, expect, it } from "vitest";
import {
  assertBatchPlayResults,
  buildCloseWithoutSavingDescriptor,
  buildConvertToSrgbDescriptor,
  buildGrainDescriptors,
  buildJpegSaveDescriptor,
  buildKeylineEffectDescriptor,
  buildNewDocumentDescriptor,
  buildRgbColorDescriptor,
  buildSelectRectDescriptor,
} from "./descriptors";

describe("Photoshop UXP batchPlay descriptor builders", () => {
  it("uses Photoshop's 'grain' key for the green RGB channel", () => {
    expect(buildRgbColorDescriptor("#102030")).toEqual({
      _obj: "RGBColor",
      red: 16,
      grain: 32,
      blue: 48,
    });
  });

  it("builds a non-destructive 8-bit sRGB document descriptor", () => {
    const desc = buildNewDocumentDescriptor(1080, 1350, true);
    expect(desc._obj).toBe("make");
    const doc = desc.new as Record<string, unknown>;
    expect(doc.depth).toBe(8);
    expect(doc.profile).toBe("sRGB IEC61966-2.1");
  });

  it("builds exact pixel rectangle selections for pane masks", () => {
    const desc = buildSelectRectDescriptor({ x: 64, y: 64, width: 952, height: 1222 });
    const to = desc.to as Record<string, { _value: number }>;
    expect(to.left._value).toBe(64);
    expect(to.top._value).toBe(64);
    expect(to.right._value).toBe(1016);
    expect(to.bottom._value).toBe(1286);
  });

  it("clips grain layer to Photos group only when target is 'photos'", () => {
    const photosOnly = buildGrainDescriptors({
      amount: 45,
      size: 1.5,
      roughness: 50,
      monochrome: true,
      target: "photos",
    });
    expect(photosOnly[0]).toMatchObject({
      _obj: "select",
      _target: [{ _ref: "layer", _name: "Photos" }],
    });
    expect(photosOnly.some((d) => d._obj === "groupEvent")).toBe(true);
    expect(photosOnly.some((d) => d._obj === "gaussianBlur")).toBe(true);

    const wholeCanvas = buildGrainDescriptors({
      amount: 45,
      size: 0.6,
      roughness: 50,
      monochrome: false,
      target: "canvas",
    });
    expect(wholeCanvas.some((d) => d._obj === "groupEvent")).toBe(false);
    expect(wholeCanvas.some((d) => d._obj === "gaussianBlur")).toBe(false);
  });

  it("maps JPEG quality 60..100 cleanly into Photoshop's 1..12 scale with embedProfiles", () => {
    const desc = buildJpegSaveDescriptor("token-123", 90, true);
    const asObj = desc.as as Record<string, unknown>;
    expect(asObj.extendedQuality).toBe(11);
    expect(desc.embedProfiles).toBe(true);
  });

  it("targets explicit document IDs for sRGB conversion and close", () => {
    const convert = buildConvertToSrgbDescriptor(42);
    expect(convert._target).toEqual([{ _ref: "document", _id: 42 }]);
    const close = buildCloseWithoutSavingDescriptor(42);
    expect(close._target).toEqual([{ _ref: "document", _id: 42 }]);
  });

  it("throws when Photoshop batchPlay returns an error descriptor", () => {
    expect(() =>
      assertBatchPlayResults(
        [{ _obj: "error", message: "Could not complete the Save command." }],
        "Save JPEG"
      )
    ).toThrow(/Save JPEG: Could not complete the Save command/);

    expect(assertBatchPlayResults([{ _obj: "ok" }], "OK step")).toEqual([
      { _obj: "ok" },
    ]);
  });

  it("builds inset keyline stroke effect descriptor", () => {
    const desc = buildKeylineEffectDescriptor(3, "#CCCCCC");
    const to = desc.to as { frameFX: { size: { _value: number } } };
    expect(to.frameFX.size._value).toBe(3);
  });
});
