import type { PhotoAsset } from "../engine/types";

/**
 * Bundled real editorial photography samples (Unsplash License) for the
 * interactive browser preview and documentation screenshots.
 */
export function createSamplePhotos(): PhotoAsset[] {
  return [
    {
      id: "sample-portrait",
      name: "Editorial Portrait.jpg",
      width: 1400,
      height: 2100,
      previewUrl: "./samples/portrait.jpg",
    },
    {
      id: "sample-coffee",
      name: "Morning Espresso.jpg",
      width: 1400,
      height: 933,
      previewUrl: "./samples/coffee.jpg",
    },
    {
      id: "sample-coast",
      name: "Golden Coast.jpg",
      width: 1400,
      height: 931,
      previewUrl: "./samples/coast.jpg",
    },
    {
      id: "sample-interior",
      name: "Minimal Studio.jpg",
      width: 1400,
      height: 935,
      previewUrl: "./samples/architecture.jpg",
    },
  ];
}
