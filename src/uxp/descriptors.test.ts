import { describe, expect, it } from "vitest";
import {
  assertBatchPlayResults,
  buildAddVerticalGuideDescriptor,
  buildCaptionTextLayerDescriptors,
  buildCardDropShadowDescriptor,
  buildCropRectDescriptor,
  buildDuplicateMergedDocumentDescriptor,
  buildCloseWithoutSavingDescriptor,
  buildConvertToSrgbDescriptor,
  buildGrainDescriptors,
  buildJpegSaveDescriptor,
  buildKeylineEffectDescriptor,
  buildNewDocumentDescriptor,
  buildPaneLayerEffectsDescriptor,
  buildRgbColorDescriptor,
  buildSelectRectDescriptor,
  buildSubtractRectSelectionDescriptor,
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

  it("combines recessed aperture innerShadow and keyline frameFX in a single layerEffects descriptor", () => {
    const combined = buildPaneLayerEffectsDescriptor({
      keylinePx: 2,
      keylineColor: "#222222",
      recessedAperture: true,
      photoWidthPx: 800,
    });
    expect(combined).not.toBeNull();
    const to = combined!.to as Record<string, unknown>;
    expect(to.frameFX).toBeDefined();
    expect(to.innerShadow).toBeDefined();

    const none = buildPaneLayerEffectsDescriptor({
      keylinePx: 0,
      keylineColor: "#222222",
      recessedAperture: false,
      photoWidthPx: 800,
    });
    expect(none).toBeNull();
  });

  it("builds a soft dropShadow descriptor scaled to paper-card width", () => {
    const desc = buildCardDropShadowDescriptor(900);
    const to = desc.to as {
      dropShadow: {
        enabled: boolean;
        blur: { _value: number };
        distance: { _value: number };
      };
    };
    expect(to.dropShadow.enabled).toBe(true);
    expect(to.dropShadow.blur._value).toBeGreaterThanOrEqual(8);
    expect(to.dropShadow.distance._value).toBeGreaterThanOrEqual(3);
  });

  it("builds subtractFrom rectangle selection descriptors for film sprocket cutouts", () => {
    const desc = buildSubtractRectSelectionDescriptor({
      x: 40,
      y: 100,
      width: 18,
      height: 26,
    });
    expect(desc._obj).toBe("subtractFrom");
    const to = desc.to as Record<string, { _value: number }>;
    expect(to.left._value).toBe(40);
    expect(to.right._value).toBe(58);
    expect(to.top._value).toBe(100);
    expect(to.bottom._value).toBe(126);
  });

  it("builds uppercase archival caption text layer descriptors positioned inside chinRect", () => {
    const empty = buildCaptionTextLayerDescriptors(
      "   ",
      { x: 100, y: 900, width: 800, height: 180 },
      1080,
      1350,
      false
    );
    expect(empty).toHaveLength(0);

    const upright = buildCaptionTextLayerDescriptors(
      "Buenos Aires · 2026",
      { x: 100, y: 900, width: 800, height: 180 },
      1080,
      1350,
      false
    );
    expect(upright.length).toBeGreaterThanOrEqual(1);
    const makeText = upright[0];
    expect(makeText._obj).toBe("make");
    const usingObj = makeText.using as {
      textKey: string;
      textClickPoint: {
        horizontal: { _value: number };
        vertical: { _value: number };
      };
    };
    expect(usingObj.textKey).toBe("BUENOS AIRES · 2026");
    expect(usingObj.textClickPoint.horizontal._value).toBeCloseTo(
      (500 / 1080) * 100,
      1
    );
    expect(usingObj.textClickPoint.vertical._value).toBeCloseTo(
      (990 / 1350) * 100,
      1
    );

    const rotated = buildCaptionTextLayerDescriptors(
      "Tokyo",
      { x: 900, y: 100, width: 160, height: 800 },
      1080,
      1350,
      true
    );
    expect(rotated.some((d) => d._obj === "transform")).toBe(true);
  });

  it("builds vertical Photoshop guide and carousel slide crop/duplicate descriptors", () => {
    const guide = buildAddVerticalGuideDescriptor(1080);
    expect(guide._obj).toBe("make");
    expect((guide.new as { position: { _value: number } }).position._value).toBe(
      1080
    );

    const dup = buildDuplicateMergedDocumentDescriptor("slide-01");
    expect(dup._obj).toBe("duplicate");
    expect(dup.merged).toBe(true);

    const crop = buildCropRectDescriptor({
      x: 1080,
      y: 0,
      width: 1080,
      height: 1350,
    });
    expect(crop._obj).toBe("crop");
    const to = crop.to as Record<string, { _value: number }>;
    expect(to.left._value).toBe(1080);
    expect(to.right._value).toBe(2160);
    expect(to.top._value).toBe(0);
    expect(to.bottom._value).toBe(1350);
  });
});
