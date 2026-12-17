import { describe, expect, it } from "vitest";
import { isValidHexColor, normalizeHexColor, parseHexColor } from "./color";

describe("color utilities", () => {
  it("parses 6-digit and 3-digit hex colors", () => {
    expect(parseHexColor("#FFFFFF")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHexColor("#000000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseHexColor("#2680eb")).toEqual({ r: 38, g: 128, b: 235 });
    expect(parseHexColor("#f0a")).toEqual({ r: 255, g: 0, b: 170 });
    expect(parseHexColor("1a1a1a")).toEqual({ r: 26, g: 26, b: 26 });
  });

  it("falls back to white on invalid hex input", () => {
    expect(parseHexColor("not-a-color")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHexColor("")).toEqual({ r: 255, g: 255, b: 255 });
  });

  it("validates and normalizes hex strings", () => {
    expect(isValidHexColor("#fff")).toBe(true);
    expect(isValidHexColor("#F5F3EE")).toBe(true);
    expect(isValidHexColor("123456")).toBe(true);
    expect(isValidHexColor("#12345")).toBe(false);
    expect(isValidHexColor("#GGGGGG")).toBe(false);

    expect(normalizeHexColor("#f0a")).toBe("#FF00AA");
    expect(normalizeHexColor(" 2680eb ")).toBe("#2680EB");
    expect(normalizeHexColor("xyz", "#000000")).toBe("#000000");
  });
});
