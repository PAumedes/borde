import type { PsDocument, UxpFileEntry, UxpPsModule } from "./photoshopBridge";

export interface UxpImageData {
  width: number;
  height: number;
  dispose: () => void;
}

export interface UxpImagingModule {
  getPixels: (options: {
    documentID: number;
    targetSize: { width: number; height: number };
    applyAlpha?: boolean;
    componentSize?: number;
  }) => Promise<{ imageData: UxpImageData }>;
  encodeImageData: (options: {
    imageData: UxpImageData;
    base64?: boolean;
  }) => Promise<string | Uint8Array>;
}

const DEFAULT_THUMBNAIL_MAX_EDGE = 512;

export function computeThumbnailSize(
  width: number,
  height: number,
  maxEdge = DEFAULT_THUMBNAIL_MAX_EDGE
): { width: number; height: number } {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { width: 1, height: 1 };
  }
  const safeMax = Math.max(1, Math.round(maxEdge));
  const longest = Math.max(width, height);
  if (longest <= safeMax) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }
  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function encodeBase64ToDataUrl(
  base64: string,
  mime = "image/jpeg"
): string {
  const trimmed = base64.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:")) return trimmed;
  return `data:${mime};base64,${trimmed}`;
}

export async function fetchPhotoshopDocumentThumbnails(
  ps: UxpPsModule,
  docs: readonly PsDocument[],
  maxEdge = DEFAULT_THUMBNAIL_MAX_EDGE
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const imaging = ps.imaging;
  if (
    !imaging ||
    typeof imaging.getPixels !== "function" ||
    typeof imaging.encodeImageData !== "function" ||
    docs.length === 0
  ) {
    return result;
  }

  await ps.core.executeAsModal(
    async () => {
      for (const doc of docs) {
        let imageData: UxpImageData | null = null;
        try {
          const pixels = await imaging.getPixels({
            documentID: doc.id,
            targetSize: computeThumbnailSize(doc.width, doc.height, maxEdge),
            applyAlpha: true,
            componentSize: 8,
          });
          imageData = pixels?.imageData ?? null;
          if (!imageData) continue;

          const encoded = await imaging.encodeImageData({
            imageData,
            base64: true,
          });
          if (typeof encoded === "string") {
            const url = encodeBase64ToDataUrl(encoded);
            if (url) result.set(doc.id, url);
          }
        } catch {
          // Skip documents whose pixels cannot be sampled (e.g. closed or unsupported mode)
        } finally {
          try {
            imageData?.dispose();
          } catch {
            // Ignore disposal failures
          }
        }
      }
    },
    { commandName: "Borde Thumbnails" }
  );

  return result;
}

const DECODABLE_MIME_BY_EXT: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

const MAX_UXP_PREVIEW_BYTES = 15 * 1024 * 1024;
const BASE64_CHUNK_BYTES = 0x8000;

export function inferImageMimeType(fileName: string): string | null {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0 || dot === fileName.length - 1) return null;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return DECODABLE_MIME_BY_EXT[ext] ?? null;
}

export function arrayBufferToDataUrl(
  buffer: ArrayBuffer,
  mime: string
): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength === 0) return "";
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += BASE64_CHUNK_BYTES) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK_BYTES);
    chunks.push(String.fromCharCode(...slice));
  }
  return encodeBase64ToDataUrl(btoa(chunks.join("")), mime);
}

export async function readUxpFilePreviewUrl(
  entry: UxpFileEntry,
  binaryFormat: unknown,
  maxBytes = MAX_UXP_PREVIEW_BYTES
): Promise<string> {
  const mime = inferImageMimeType(entry.name);
  if (!mime || typeof entry.read !== "function") return "";
  try {
    const data = await entry.read({ format: binaryFormat });
    if (!(data instanceof ArrayBuffer) || data.byteLength === 0) return "";
    if (data.byteLength > maxBytes) return "";
    return arrayBufferToDataUrl(data, mime);
  } catch {
    return "";
  }
}
