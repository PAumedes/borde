import { describe, expect, it, vi } from "vitest";
import {
  arrayBufferToDataUrl,
  computeThumbnailSize,
  encodeBase64ToDataUrl,
  fetchPhotoshopDocumentThumbnails,
  inferImageMimeType,
  readUxpFilePreviewUrl,
  type UxpImagingModule,
} from "./thumbnails";
import type { PsDocument, UxpFileEntry, UxpPsModule } from "./photoshopBridge";

describe("Photoshop UXP document thumbnails", () => {
  it("computes aspect-preserving thumbnail sizes without upscaling", () => {
    expect(computeThumbnailSize(4000, 3000, 512)).toEqual({
      width: 512,
      height: 384,
    });
    expect(computeThumbnailSize(2000, 3000, 600)).toEqual({
      width: 400,
      height: 600,
    });
    expect(computeThumbnailSize(320, 240, 512)).toEqual({
      width: 320,
      height: 240,
    });
    expect(computeThumbnailSize(0, -10, 512)).toEqual({
      width: 1,
      height: 1,
    });
  });

  it("normalizes raw base64 and existing data URLs cleanly", () => {
    expect(encodeBase64ToDataUrl("abc123==")).toBe(
      "data:image/jpeg;base64,abc123=="
    );
    expect(
      encodeBase64ToDataUrl("data:image/png;base64,xyz999==")
    ).toBe("data:image/png;base64,xyz999==");
    expect(encodeBase64ToDataUrl("   ")).toBe("");
  });

  it("returns an empty map when Photoshop imaging API is unavailable", async () => {
    const ps = {
      app: { activeDocument: null, documents: [] },
      core: { executeAsModal: vi.fn(async (fn) => fn()) },
      action: { batchPlay: vi.fn(async () => []) },
    } as unknown as UxpPsModule;

    const docs: PsDocument[] = [
      { id: 1, title: "A.psd", width: 2000, height: 1000 },
    ];
    const map = await fetchPhotoshopDocumentThumbnails(ps, docs);
    expect(map.size).toBe(0);
    expect(ps.core.executeAsModal).not.toHaveBeenCalled();
  });

  it("extracts thumbnails in a single modal scope, disposes imageData, and skips failed docs", async () => {
    const dispose1 = vi.fn();
    const dispose2 = vi.fn();
    const dispose3 = vi.fn();

    const imaging: UxpImagingModule = {
      getPixels: vi.fn(async ({ documentID }) => {
        if (documentID === 2) {
          throw new Error("Unsupported 32-bit mode");
        }
        return {
          imageData: {
            width: 512,
            height: 384,
            dispose: documentID === 1 ? dispose1 : dispose3,
          },
        };
      }),
      encodeImageData: vi.fn(async ({ imageData }) => {
        if (imageData.dispose === dispose1) return "BASE64_DOC_1";
        if (imageData.dispose === dispose2) return "BASE64_DOC_2";
        return "BASE64_DOC_3";
      }),
    };

    const executeAsModal = vi.fn(async (fn: () => Promise<void>) => {
      await fn();
    });

    const ps = {
      app: { activeDocument: null, documents: [] },
      core: { executeAsModal },
      action: { batchPlay: vi.fn(async () => []) },
      imaging,
    } as unknown as UxpPsModule;

    const docs: PsDocument[] = [
      { id: 1, title: "Landscape.psd", width: 4000, height: 3000 },
      { id: 2, title: "HDR.exr", width: 2000, height: 2000 },
      { id: 3, title: "Portrait.psd", width: 1000, height: 2000 },
    ];

    const map = await fetchPhotoshopDocumentThumbnails(ps, docs, 512);

    expect(executeAsModal).toHaveBeenCalledTimes(1);
    expect(map.get(1)).toBe("data:image/jpeg;base64,BASE64_DOC_1");
    expect(map.has(2)).toBe(false);
    expect(map.get(3)).toBe("data:image/jpeg;base64,BASE64_DOC_3");
    expect(dispose1).toHaveBeenCalledTimes(1);
    expect(dispose3).toHaveBeenCalledTimes(1);
  });

  it("infers decodable raster MIME types and skips non-browser formats like PSD/TIFF", () => {
    expect(inferImageMimeType("photo.JPG")).toBe("image/jpeg");
    expect(inferImageMimeType("scan.png")).toBe("image/png");
    expect(inferImageMimeType("frame.webp")).toBe("image/webp");
    expect(inferImageMimeType("master.psd")).toBeNull();
    expect(inferImageMimeType("archive.tiff")).toBeNull();
  });

  it("encodes binary ArrayBuffers to data URLs and reads UXP file entries safely", async () => {
    const bytes = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    expect(arrayBufferToDataUrl(bytes.buffer, "image/jpeg")).toBe(
      "data:image/jpeg;base64,SGVsbG8="
    );

    const jpgEntry: UxpFileEntry = {
      name: "street.jpg",
      nativePath: "/photos/street.jpg",
      isFile: true,
      read: vi.fn(async () => bytes.buffer),
    };
    const url = await readUxpFilePreviewUrl(jpgEntry, "binary");
    expect(url).toBe("data:image/jpeg;base64,SGVsbG8=");

    const psdEntry: UxpFileEntry = {
      name: "layered.psd",
      nativePath: "/photos/layered.psd",
      isFile: true,
      read: vi.fn(async () => bytes.buffer),
    };
    expect(await readUxpFilePreviewUrl(psdEntry, "binary")).toBe("");
    expect(psdEntry.read).not.toHaveBeenCalled();
  });
});
