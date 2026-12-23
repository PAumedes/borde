export type AspectRatioId =
  | "4:5"
  | "3:4"
  | "1:1"
  | "1.91:1"
  | "9:16"
  | "custom";

export interface AspectRatioPreset {
  id: AspectRatioId;
  label: string;
  shortLabel: string;
  description: string;
  width: number;
  height: number;
}

export type TemplateId =
  | "single"
  | "diptych-col"
  | "diptych-row"
  | "diptych-detail"
  | "triptych-col"
  | "triptych-row"
  | "triptych-feature-left"
  | "triptych-feature-top"
  | "quad-grid";

export interface TemplateDefinition {
  id: TemplateId;
  label: string;
  category: "single" | "diptych" | "triptych" | "quad";
  paneCount: number;
  supportsSplitRatio: boolean;
  defaultSplitRatio: number;
}

export type SourceMode = "multi" | "single";
export type FitMode = "cover" | "contain";
export type GrainTarget = "photos" | "canvas";
export type ExportMode = "jpeg" | "psd";
export type FrameStyleId =
  | "gallery"
  | "polaroid-600"
  | "instax-mini"
  | "instax-square"
  | "instax-wide"
  | "diapo-ektachrome"
  | "film-35mm"
  | "film-70mm";

export interface FrameConfig {
  style: FrameStyleId;
  /** Optional minimalistic caption printed on instant frame bottom chin */
  caption: string;
  /** Subtle drop shadow under instant cards */
  showShadow: boolean;
  /** Rotate instant paper-card frame orientation 90° (e.g., portrait vs landscape Instax Wide) */
  rotated: boolean;
}

export interface PaneState {
  photoId: string | null;
  fitMode: FitMode;
  zoom: number; // 1.0 to 4.0
  panX: number; // -1.0 to 1.0
  panY: number; // -1.0 to 1.0
  /** Optional per-pane caption override for multi-photo instant/diapo frames */
  caption?: string;
}

export interface PassePartoutConfig {
  /** Outer margin as percentage of shortest canvas side (0 - 25) */
  marginPercent: number;
  /** Extra bottom margin as percentage of shortest canvas side (0 - 12) */
  galleryOffsetPercent: number;
  /** Inner gap between panes in output px at 1x (0 - 80) */
  gutterPx: number;
  /** Thin inner keyline stroke around each pane in px at 1x (0 - 8) */
  keylinePx: number;
  keylineColor: string;
}

export interface GrainConfig {
  /** 0 - 100 */
  amount: number;
  /** 0.5 - 3.0 (grain coarseness) */
  size: number;
  /** 0 - 100 (grain contrast / clumpiness) */
  roughness: number;
  monochrome: boolean;
  target: GrainTarget;
}

export interface ExportConfig {
  mode: ExportMode;
  jpegQuality: number; // 60 - 100
  convertToSrgb: boolean;
  fileNamePrefix: string;
}

export interface LayoutConfig {
  aspectRatio: AspectRatioId;
  customWidth: number;
  customHeight: number;
  scale: 1 | 2;
  /** Number of horizontal seamless Instagram carousel slides (1 = single post, 2-10 = carousel) */
  carouselSlides: number;
  template: TemplateId;
  splitRatio: number; // 0.25 - 0.75
  sourceMode: SourceMode;
  backgroundColor: string;
  passePartout: PassePartoutConfig;
  frame: FrameConfig;
  grain: GrainConfig;
  panes: PaneState[];
  exportConfig: ExportConfig;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ComputedLayout {
  canvasWidth: number;
  canvasHeight: number;
  slideCount: number;
  slideWidth: number;
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  innerBounds: Rect;
  gutterPx: number;
  keylinePx: number;
  panes: Rect[];
}

export interface ImagePlacement {
  /** Destination rect in canvas coordinates before clipping to the pane */
  drawRect: Rect;
  /** Normalized scale applied to natural image dimensions */
  scale: number;
}

export interface PhotoAsset {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Browser object URL or data URL for preview */
  previewUrl: string;
  /** Optional Photoshop document ID when running inside UXP */
  psDocumentId?: number;
  /** Optional native file path */
  nativePath?: string;
  /** Optional UXP File entry retained for createSessionToken() */
  uxpFileEntry?: unknown;
}
