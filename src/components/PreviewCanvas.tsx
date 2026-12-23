import {
  useEffect,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { filterImageFiles, resolvePaneSourceId } from "../engine/assignments";
import { renderLayoutToCanvas } from "../engine/canvasRenderer";
import { computePaneFrameGeometry } from "../engine/frames";
import {
  clamp,
  computeDragPanDelta,
  createDefaultPane,
  MAX_ZOOM,
  MIN_ZOOM,
} from "../engine/layout";
import type { ComputedLayout, LayoutConfig, PaneState } from "../engine/types";
import type { TranslationKey } from "../i18n/translations";
import { ResettableSlider } from "./ResettableSlider";

const DEFAULT_PANE_ZOOM = createDefaultPane().zoom;

interface PreviewCanvasProps {
  config: LayoutConfig;
  layout: ComputedLayout;
  paneCount: number;
  selectedPane: number;
  loadedImages: Map<string, HTMLImageElement>;
  layoutOnlyPreview: boolean;
  onSelectPane: (index: number) => void;
  onUpdatePane: (index: number, patch: Partial<PaneState>) => void;
  onSwapPanes: () => void;
  onDropFiles?: (files: File[], targetPane: number) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const PREVIEW_MAX_DIM = 960;
const FALLBACK_PAN_SENSITIVITY = 1.0;
const WHEEL_ZOOM_STEP = 0.1;

export function PreviewCanvas({
  config,
  layout,
  paneCount,
  selectedPane,
  loadedImages,
  layoutOnlyPreview,
  onSelectPane,
  onUpdatePane,
  onSwapPanes,
  onDropFiles,
  t,
}: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dropHoverPane, setDropHoverPane] = useState<number | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const dragStateRef = useRef<{
    paneIndex: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderLayoutToCanvas(canvas, config, loadedImages, {
      maxDimension: PREVIEW_MAX_DIM,
      selectedPaneIndex: paneCount > 1 ? selectedPane : null,
      showSelectionOutline: paneCount > 1,
      showCarouselGuides: config.carouselSlides > 1,
      emptyPaneHint: t("canvas.addPhoto"),
    });
  }, [config, loadedImages, selectedPane, paneCount, t]);

  const hitTestPane = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const normX = ((clientX - rect.left) / rect.width) * layout.canvasWidth;
    const normY = ((clientY - rect.top) / rect.height) * layout.canvasHeight;

    const fullWidthSpan =
      layout.panes.length === 1 ? layout.canvasWidth : undefined;

    for (let i = 0; i < layout.panes.length; i++) {
      const geom = computePaneFrameGeometry(
        layout.panes[i],
        config.frame.style,
        config.frame.rotated,
        fullWidthSpan
      );
      const hit = geom.cardRect;
      if (
        normX >= hit.x &&
        normX <= hit.x + hit.width &&
        normY >= hit.y &&
        normY <= hit.y + hit.height
      ) {
        return i;
      }
    }
    return null;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const hit = hitTestPane(e.clientX, e.clientY);
    if (hit == null) return;
    onSelectPane(hit);
    const pane = config.panes[hit];
    dragStateRef.current = {
      paneIndex: hit,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pane.panX,
      startPanY: pane.panY,
    };
    if (typeof e.currentTarget.setPointerCapture === "function") {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenDx = e.clientX - drag.startX;
    const screenDy = e.clientY - drag.startY;

    const paneState = config.panes[drag.paneIndex];
    const paneRect = layout.panes[drag.paneIndex];
    const sourceId = resolvePaneSourceId(
      config.panes,
      drag.paneIndex,
      config.sourceMode
    );
    const img = sourceId ? loadedImages.get(sourceId) : undefined;

    let dPanX: number;
    let dPanY: number;

    if (
      img &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0 &&
      paneState &&
      paneRect
    ) {
      const fullWidthSpan =
        layout.panes.length === 1 ? layout.canvasWidth : undefined;
      const geom = computePaneFrameGeometry(
        paneRect,
        config.frame.style,
        config.frame.rotated,
        fullWidthSpan
      );
      const canvasDx = (screenDx / Math.max(1, rect.width)) * layout.canvasWidth;
      const canvasDy =
        (screenDy / Math.max(1, rect.height)) * layout.canvasHeight;
      const delta = computeDragPanDelta(
        canvasDx,
        canvasDy,
        geom.photoRect,
        img.naturalWidth,
        img.naturalHeight,
        paneState.fitMode,
        paneState.zoom
      );
      dPanX = delta.dPanX;
      dPanY = delta.dPanY;
    } else {
      dPanX =
        (screenDx / Math.max(1, rect.width)) * FALLBACK_PAN_SENSITIVITY;
      dPanY =
        (screenDy / Math.max(1, rect.height)) * FALLBACK_PAN_SENSITIVITY;
    }

    onUpdatePane(drag.paneIndex, {
      panX: clamp(drag.startPanX + dPanX, -1, 1),
      panY: clamp(drag.startPanY + dPanY, -1, 1),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleWheel = (e: ReactWheelEvent<HTMLCanvasElement>) => {
    const idx = hitTestPane(e.clientX, e.clientY) ?? selectedPane;
    const pane = config.panes[idx];
    if (!pane) return;
    const delta = e.deltaY < 0 ? WHEEL_ZOOM_STEP : -WHEEL_ZOOM_STEP;
    onUpdatePane(idx, {
      zoom: clamp(Number((pane.zoom + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM),
    });
  };

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!onDropFiles || !e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDraggingFile(true);
    setDropHoverPane(hitTestPane(e.clientX, e.clientY));
  };

  const handleDragLeave = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDraggingFile(false);
      setDropHoverPane(null);
    }
  };

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!onDropFiles) return;
    e.preventDefault();
    const targetPane = hitTestPane(e.clientX, e.clientY) ?? selectedPane;
    setIsDraggingFile(false);
    setDropHoverPane(null);
    const images = filterImageFiles(Array.from(e.dataTransfer.files));
    if (images.length > 0) {
      onDropFiles(images, targetPane);
    }
  };

  const activePane = config.panes[selectedPane] ?? config.panes[0];

  return (
    <section className="preview-column">
      <div
        className={`canvas-stage ${isDraggingFile ? "drop-active" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <canvas
          ref={canvasRef}
          className="preview-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          title={t("canvas.tooltip")}
        />
        {isDraggingFile && (
          <div className="drop-badge">
            {paneCount > 1 && dropHoverPane != null
              ? t("canvas.dropOntoPane", { n: dropHoverPane + 1 })
              : t("canvas.dropHere")}
          </div>
        )}
      </div>

      {layoutOnlyPreview && <p className="hint-text">{t("canvas.layoutOnlyPreview")}</p>}
      <div className="pane-toolbar">
        <div className="pane-tabs">
          {Array.from({ length: paneCount }, (_, i) => (
            <button
              key={i}
              type="button"
              className={`pill-btn ${selectedPane === i ? "active" : ""}`}
              onClick={() => onSelectPane(i)}
            >
              {t("pane.label", { n: i + 1 })}
            </button>
          ))}
        </div>

        <div className="pane-controls">
          <label className="zoom-inline">
            <span className="slider-value">
              {t("pane.zoom", { value: activePane.zoom.toFixed(1) })}
            </span>
            <ResettableSlider
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={activePane.zoom}
              defaultValue={DEFAULT_PANE_ZOOM}
              className="zoom-range"
              resetHint={t("slider.doubleClickReset")}
              onChange={(zoom) => onUpdatePane(selectedPane, { zoom })}
            />
          </label>

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              onUpdatePane(selectedPane, {
                fitMode: activePane.fitMode === "cover" ? "contain" : "cover",
              })
            }
          >
            {activePane.fitMode === "cover" ? t("pane.fill") : t("pane.fit")}
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              onUpdatePane(selectedPane, { zoom: 1, panX: 0, panY: 0 })
            }
          >
            {t("pane.reset")}
          </button>

          {paneCount > 1 && config.sourceMode === "multi" && (
            <button
              type="button"
              className="secondary-btn"
              onClick={onSwapPanes}
            >
              {t("pane.swap")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
