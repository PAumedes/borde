import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "./layout";
import {
  buildShareableLookUrl,
  decodeLookParam,
  encodeLookParam,
} from "./shareUrl";

describe("shareable look URL codec", () => {
  it("round-trips layout, frame, grain, and Unicode captions losslessly", () => {
    const cfg = createDefaultConfig();
    cfg.aspectRatio = "9:16";
    cfg.template = "diptych-col";
    cfg.splitRatio = 0.62;
    cfg.backgroundColor = "#141414";
    cfg.frame.style = "polaroid-600";
    cfg.frame.caption = "Córdoba · Otoño 2026";
    cfg.frame.rotated = true;
    cfg.grain.amount = 38;

    const encoded = encodeLookParam(cfg);
    expect(encoded).not.toMatch(/[+/=]/);

    const decoded = decodeLookParam(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.aspectRatio).toBe("9:16");
    expect(decoded!.template).toBe("diptych-col");
    expect(decoded!.splitRatio).toBeCloseTo(0.62, 3);
    expect(decoded!.backgroundColor).toBe("#141414");
    expect(decoded!.frame.style).toBe("polaroid-600");
    expect(decoded!.frame.caption).toBe("Córdoba · Otoño 2026");
    expect(decoded!.frame.rotated).toBe(true);
    expect(decoded!.grain.amount).toBe(38);
  });

  it("builds a clean shareable URL preserving base path and locale", () => {
    const cfg = createDefaultConfig();
    const url = buildShareableLookUrl(
      "https://paumedes.github.io/borde/app/?lang=en&look=old",
      cfg,
      "es"
    );
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      "https://paumedes.github.io/borde/app/"
    );
    expect(parsed.searchParams.get("lang")).toBe("es");
    expect(parsed.searchParams.get("look")).toBeTruthy();
    expect(decodeLookParam(parsed.searchParams.get("look"))).not.toBeNull();
  });

  it("rejects malformed or tampered look parameters safely", () => {
    expect(decodeLookParam(null)).toBeNull();
    expect(decodeLookParam("")).toBeNull();
    expect(decodeLookParam("!!!not-base64!!!")).toBeNull();
  });
});
