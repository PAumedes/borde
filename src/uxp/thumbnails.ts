import type { PsDocument, UxpPsModule } from "./photoshopBridge";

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
