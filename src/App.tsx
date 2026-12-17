import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { TemplateIcon } from "./components/TemplateIcon";
import {
  downloadLayoutAsJpeg,
  renderLayoutToCanvas,
  sampleMutedColorFromImage,
} from "./engine/canvasRenderer";
import {
  ASPECT_RATIO_PRESETS,
  BACKGROUND_SWATCHES,
  TEMPLATES,
  clamp,
  computeLayout,
  createDefaultConfig,
  getTemplateDef,
} from "./engine/layout";
import type {
  AspectRatioId,
  LayoutConfig,
  PaneState,
  PhotoAsset,
  TemplateId,
} from "./engine/types";
import { createSamplePhotos } from "./preview/samplePhotos";
import {
  isUxpEnvironment,
  listOpenPhotoshopDocuments,
  pickUxpLocalPhotos,
  runPhotoshopBuild,
} from "./uxp/photoshopBridge";

type PanelTab = "layout" | "frame" | "grain" | "export";

export function App() {
  const inUxp = useMemo(() => isUxpEnvironment(), []);

  const [config, setConfig] = useState<LayoutConfig>(() => createDefaultConfig());
  const [photos, setPhotos] = useState<PhotoAsset[]>([]);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("layout");
  const [selectedPane, setSelectedPane] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    paneIndex: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const layout = useMemo(() => computeLayout(config), [config]);
  const templateDef = useMemo(
    () => getTemplateDef(config.template),
    [config.template]
  );

  // Initialize sample photos in browser preview or open docs in Photoshop UXP
  useEffect(() => {
    if (inUxp) {
      const openDocs = listOpenPhotoshopDocuments();
      if (openDocs.length > 0) {
        setPhotos(openDocs);
        setConfig((prev) => ({
          ...prev,
          panes: prev.panes.map((pane, idx) => ({
            ...pane,
            photoId: openDocs[idx % openDocs.length]?.id ?? null,
          })),
        }));
      }
    } else {
      const samples = createSamplePhotos();
      setPhotos(samples);
      setConfig((prev) => ({
        ...prev,
        panes: prev.panes.map((pane, idx) => ({
          ...pane,
          photoId: samples[idx % samples.length]?.id ?? null,
        })),
      }));
    }
  }, [inUxp]);

  // Load preview HTMLImageElement objects whenever photos change
  useEffect(() => {
    let cancelled = false;
    const toLoad = photos.filter(
      (p) => p.previewUrl && !loadedImages.has(p.id)
    );
    if (toLoad.length === 0) return;

    toLoad.forEach((asset) => {
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        setLoadedImages((prev) => {
          const next = new Map(prev);
          next.set(asset.id, img);
          return next;
        });
      };
      img.src = asset.previewUrl;
    });

    return () => {
      cancelled = true;
    };
  }, [photos, loadedImages]);

  // Keep selectedPane in range when template changes
  useEffect(() => {
    if (selectedPane >= templateDef.paneCount) {
      setSelectedPane(0);
    }
  }, [selectedPane, templateDef.paneCount]);

  // Re-render live preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderLayoutToCanvas(canvas, config, loadedImages, {
      maxDimension: 960,
      selectedPaneIndex: templateDef.paneCount > 1 ? selectedPane : null,
      showSelectionOutline: templateDef.paneCount > 1,
    });
  }, [config, loadedImages, selectedPane, templateDef.paneCount]);

  const updatePane = useCallback(
    (index: number, patch: Partial<PaneState>) => {
      setConfig((prev) => ({
        ...prev,
        panes: prev.panes.map((p, i) => (i === index ? { ...p, ...patch } : p)),
      }));
    },
    []
  );

  const handleSelectTemplate = (id: TemplateId) => {
    const def = getTemplateDef(id);
    setConfig((prev) => ({
      ...prev,
      template: id,
      splitRatio: def.defaultSplitRatio,
    }));
  };

  const handleSelectAspect = (id: AspectRatioId) => {
    setConfig((prev) => ({ ...prev, aspectRatio: id }));
  };

  const handleBrowserUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newAssets: PhotoAsset[] = [];
    Array.from(files).forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      const id = `upload-${Date.now()}-${idx}`;
      const asset: PhotoAsset = {
        id,
        name: file.name,
        width: 1080,
        height: 1080,
        previewUrl: url,
      };
      newAssets.push(asset);

      const probe = new Image();
      probe.onload = () => {
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === id
              ? { ...p, width: probe.naturalWidth, height: probe.naturalHeight }
              : p
          )
        );
      };
      probe.src = url;
    });

    setPhotos((prev) => [...newAssets, ...prev]);
    // Auto-assign uploaded photos starting at the currently selected pane
    setConfig((prev) => {
      const nextPanes = [...prev.panes];
      if (prev.sourceMode === "single") {
        nextPanes[0] = { ...nextPanes[0], photoId: newAssets[0].id };
      } else {
        newAssets.forEach((a, i) => {
          const targetIdx = (selectedPane + i) % nextPanes.length;
          nextPanes[targetIdx] = { ...nextPanes[targetIdx], photoId: a.id };
        });
      }
      return { ...prev, panes: nextPanes };
    });
    setStatusMessage(`Loaded ${newAssets.length} photo(s).`);
    e.target.value = "";
  };

  const handleUxpPickFiles = async () => {
    const picked = await pickUxpLocalPhotos();
    if (picked.length === 0) return;
    setPhotos((prev) => [...picked, ...prev]);
    updatePane(selectedPane, { photoId: picked[0].id });
    setStatusMessage(`Added ${picked.length} local file(s).`);
  };

  const handleRefreshPsDocs = () => {
    const docs = listOpenPhotoshopDocuments();
    setPhotos((prev) => {
      const nonDocs = prev.filter((p) => p.psDocumentId == null);
      return [...docs, ...nonDocs];
    });
    setStatusMessage(`Found ${docs.length} open Photoshop document(s).`);
  };

  const handleSwapPanes = () => {
    if (templateDef.paneCount < 2) return;
    setConfig((prev) => {
      const next = [...prev.panes];
      const nextIdx = (selectedPane + 1) % templateDef.paneCount;
      const tmp = next[selectedPane];
      next[selectedPane] = next[nextIdx];
      next[nextIdx] = tmp;
      return { ...prev, panes: next };
    });
  };

  const handleEyedropper = () => {
    const activePhotoId =
      config.sourceMode === "single"
        ? config.panes[0]?.photoId
        : config.panes[selectedPane]?.photoId;
    const img = activePhotoId ? loadedImages.get(activePhotoId) : undefined;
    if (!img) {
      setStatusMessage("Load a preview image first to sample its tone.");
      return;
    }
    const sampled = sampleMutedColorFromImage(img);
    setConfig((prev) => ({ ...prev, backgroundColor: sampled }));
    setStatusMessage(`Sampled ${sampled} from photo.`);
  };

  // Interactive canvas drag-to-pan & hit-test pane selection
  const hitTestPane = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const normX = ((clientX - rect.left) / rect.width) * layout.canvasWidth;
    const normY = ((clientY - rect.top) / rect.height) * layout.canvasHeight;

    for (let i = 0; i < layout.panes.length; i++) {
      const p = layout.panes[i];
      if (
        normX >= p.x &&
        normX <= p.x + p.width &&
        normY >= p.y &&
        normY <= p.y + p.height
      ) {
        return i;
      }
    }
    return null;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const hit = hitTestPane(e.clientX, e.clientY);
    if (hit == null) return;
    setSelectedPane(hit);
    const pane = config.panes[hit];
    dragStateRef.current = {
      paneIndex: hit,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pane.panX,
      startPanY: pane.panY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sensitivity = 2.6;
    const dx = ((e.clientX - drag.startX) / Math.max(1, rect.width)) * sensitivity;
    const dy = ((e.clientY - drag.startY) / Math.max(1, rect.height)) * sensitivity;

    updatePane(drag.paneIndex, {
      panX: clamp(drag.startPanX + dx, -1, 1),
      panY: clamp(drag.startPanY + dy, -1, 1),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleWheel = (e: ReactWheelEvent<HTMLCanvasElement>) => {
    const hit = hitTestPane(e.clientX, e.clientY);
    const idx = hit ?? selectedPane;
    const pane = config.panes[idx];
    if (!pane) return;
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    updatePane(idx, { zoom: clamp(Number((pane.zoom + delta).toFixed(2)), 1, 4) });
  };

  const handleExport = async () => {
    setIsExporting(true);
    setStatusMessage("Exporting...");
    try {
      if (inUxp) {
        const res = await runPhotoshopBuild(config, photos);
        setStatusMessage(res.status);
      } else {
        const filename = downloadLayoutAsJpeg(config, loadedImages);
        setStatusMessage(`Downloaded ${filename}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMessage(`Export failed: ${msg}`);
    } finally {
      setIsExporting(false);
    }
  };

  const activePane = config.panes[selectedPane] ?? config.panes[0];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-title">IG Frame Studio</span>
          <span className="badge">
            {inUxp ? "Photoshop UXP" : "Browser Preview"}
          </span>
        </div>
        <span className="dims-pill">
          {layout.canvasWidth} × {layout.canvasHeight} px
        </span>
      </header>

      <div className="workspace">
        {/* Left: Live Interactive Canvas */}
        <section className="preview-column">
          <div className="canvas-stage">
            <canvas
              ref={canvasRef}
              className="preview-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              title="Click a pane to select, drag to pan, scroll to zoom"
            />
          </div>

          <div className="pane-toolbar">
            <div className="pane-tabs">
              {Array.from({ length: templateDef.paneCount }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`pill-btn ${selectedPane === i ? "active" : ""}`}
                  onClick={() => setSelectedPane(i)}
                >
                  Pane {i + 1}
                </button>
              ))}
            </div>

            <div className="pane-controls">
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span className="slider-value">
                  Zoom {activePane.zoom.toFixed(1)}×
                </span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.05}
                  value={activePane.zoom}
                  style={{ width: 90 }}
                  onChange={(e) =>
                    updatePane(selectedPane, { zoom: Number(e.target.value) })
                  }
                />
              </label>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  updatePane(selectedPane, {
                    fitMode: activePane.fitMode === "cover" ? "contain" : "cover",
                  })
                }
              >
                {activePane.fitMode === "cover" ? "Fill" : "Fit"}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  updatePane(selectedPane, { zoom: 1, panX: 0, panY: 0 })
                }
              >
                Reset
              </button>

              {templateDef.paneCount > 1 && config.sourceMode === "multi" && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleSwapPanes}
                >
                  Swap
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right: Photoshop Panel Controls */}
        <aside className="controls-column">
          <nav className="nav-tabs" aria-label="Plugin sections">
            {(
              [
                ["layout", "Layout"],
                ["frame", "Frame"],
                ["grain", "Grain"],
                ["export", "Export"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`nav-tab ${activeTab === id ? "active" : ""}`}
                onClick={() => setActiveTab(id)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="controls-scroll">
            {activeTab === "layout" && (
              <>
                <div className="section">
                  <div className="section-header">
                    <span className="section-title">Aspect Ratio</span>
                    <div className="segmented" style={{ width: 84 }}>
                      <button
                        type="button"
                        className={config.scale === 1 ? "active" : ""}
                        onClick={() => setConfig((p) => ({ ...p, scale: 1 }))}
                      >
                        1×
                      </button>
                      <button
                        type="button"
                        className={config.scale === 2 ? "active" : ""}
                        onClick={() => setConfig((p) => ({ ...p, scale: 2 }))}
                      >
                        2×
                      </button>
                    </div>
                  </div>

                  <div className="pill-grid">
                    {ASPECT_RATIO_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`pill-btn ${config.aspectRatio === preset.id ? "active" : ""}`}
                        onClick={() => handleSelectAspect(preset.id)}
                        title={preset.description}
                      >
                        {preset.shortLabel}
                      </button>
                    ))}
                  </div>

                  {config.aspectRatio === "custom" && (
                    <div className="inline-inputs">
                      <div className="field">
                        <label>Width (px)</label>
                        <input
                          type="number"
                          className="text-input"
                          min={200}
                          max={6000}
                          value={config.customWidth}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              customWidth: Number(e.target.value) || 1080,
                            }))
                          }
                        />
                      </div>
                      <div className="field">
                        <label>Height (px)</label>
                        <input
                          type="number"
                          className="text-input"
                          min={200}
                          max={6000}
                          value={config.customHeight}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              customHeight: Number(e.target.value) || 1350,
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="section">
                  <span className="section-title">Photo Mode</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={config.sourceMode === "multi" ? "active" : ""}
                      onClick={() =>
                        setConfig((p) => ({ ...p, sourceMode: "multi" }))
                      }
                    >
                      Multi-Photo
                    </button>
                    <button
                      type="button"
                      className={config.sourceMode === "single" ? "active" : ""}
                      onClick={() =>
                        setConfig((p) => ({ ...p, sourceMode: "single" }))
                      }
                    >
                      Single Photo (Crops)
                    </button>
                  </div>
                </div>

                <div className="section">
                  <span className="section-title">Template</span>
                  <div className="template-grid">
                    {TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        className={`template-card ${config.template === tpl.id ? "active" : ""}`}
                        onClick={() => handleSelectTemplate(tpl.id)}
                        title={tpl.label}
                      >
                        <TemplateIcon id={tpl.id} />
                        <span className="template-label">
                          {tpl.label.replace(/^Dupla · |^Triptych · /, "")}
                        </span>
                      </button>
                    ))}
                  </div>

                  {templateDef.supportsSplitRatio && (
                    <div className="slider-row">
                      <div className="slider-meta">
                        <span>Split Proportion</span>
                        <span className="slider-value">
                          {Math.round(config.splitRatio * 100)} /{" "}
                          {Math.round((1 - config.splitRatio) * 100)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={0.75}
                        step={0.01}
                        value={config.splitRatio}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            splitRatio: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="section">
                  <div className="section-header">
                    <span className="section-title">
                      {config.sourceMode === "single"
                        ? "Source Photo"
                        : `Photo for Pane ${selectedPane + 1}`}
                    </span>
                    <div style={{ display: "flex", gap: 4 }}>
                      {inUxp ? (
                        <>
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={handleRefreshPsDocs}
                          >
                            Open Docs
                          </button>
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={handleUxpPickFiles}
                          >
                            + File
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            style={{ display: "none" }}
                            onChange={handleBrowserUpload}
                          />
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            + Upload Photos
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="photo-strip">
                    {photos.map((photo) => {
                      const targetPaneIdx =
                        config.sourceMode === "single" ? 0 : selectedPane;
                      const isAssigned =
                        config.panes[targetPaneIdx]?.photoId === photo.id;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          className={`photo-thumb ${isAssigned ? "active" : ""}`}
                          onClick={() =>
                            updatePane(targetPaneIdx, { photoId: photo.id })
                          }
                          title={`${photo.name} (${photo.width}×${photo.height})`}
                        >
                          {photo.previewUrl ? (
                            <img src={photo.previewUrl} alt={photo.name} />
                          ) : (
                            <div className="photo-thumb-placeholder">PSD</div>
                          )}
                          <span className="photo-thumb-name">{photo.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === "frame" && (
              <>
                <div className="section">
                  <span className="section-title">Passe-Partout</span>

                  <div className="slider-row">
                    <div className="slider-meta">
                      <span>Outer Margin</span>
                      <span className="slider-value">
                        {config.passePartout.marginPercent}% ({layout.margins.top}
                        px)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      step={0.5}
                      value={config.passePartout.marginPercent}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          passePartout: {
                            ...p.passePartout,
                            marginPercent: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </div>

                  <div className="slider-row">
                    <div className="slider-meta">
                      <span>Gallery Bottom Offset</span>
                      <span className="slider-value">
                        +{config.passePartout.galleryOffsetPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.5}
                      value={config.passePartout.galleryOffsetPercent}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          passePartout: {
                            ...p.passePartout,
                            galleryOffsetPercent: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </div>

                  {templateDef.paneCount > 1 && (
                    <div className="slider-row">
                      <div className="slider-meta">
                        <span>Inner Gutter</span>
                        <span className="slider-value">
                          {config.passePartout.gutterPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={80}
                        step={1}
                        value={config.passePartout.gutterPx}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            passePartout: {
                              ...p.passePartout,
                              gutterPx: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="section">
                  <span className="section-title">Background Color</span>
                  <div className="swatch-row">
                    {BACKGROUND_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        className={`swatch ${config.backgroundColor.toUpperCase() === s.hex ? "active" : ""}`}
                        style={{ backgroundColor: s.hex }}
                        title={s.label}
                        onClick={() =>
                          setConfig((p) => ({ ...p, backgroundColor: s.hex }))
                        }
                      />
                    ))}
                    <input
                      type="color"
                      className="color-input"
                      value={config.backgroundColor}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          backgroundColor: e.target.value.toUpperCase(),
                        }))
                      }
                      title="Custom background color"
                    />
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={handleEyedropper}
                      title="Sample average tone from active photo"
                    >
                      Match Photo
                    </button>
                  </div>

                  <div className="field">
                    <label>Hex</label>
                    <input
                      type="text"
                      className="text-input"
                      value={config.backgroundColor}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          backgroundColor: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="section">
                  <span className="section-title">Inner Keyline Border</span>
                  <div className="slider-row">
                    <div className="slider-meta">
                      <span>Stroke Width</span>
                      <span className="slider-value">
                        {config.passePartout.keylinePx}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={1}
                      value={config.passePartout.keylinePx}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          passePartout: {
                            ...p.passePartout,
                            keylinePx: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </div>

                  {config.passePartout.keylinePx > 0 && (
                    <div className="swatch-row">
                      <input
                        type="color"
                        className="color-input"
                        value={config.passePartout.keylineColor}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            passePartout: {
                              ...p.passePartout,
                              keylineColor: e.target.value,
                            },
                          }))
                        }
                      />
                      <span className="slider-value">
                        {config.passePartout.keylineColor.toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === "grain" && (
              <div className="section">
                <div className="section-header">
                  <span className="section-title">Film Grain</span>
                  {config.grain.amount > 0 && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          grain: { ...p.grain, amount: 0 },
                        }))
                      }
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span>Amount</span>
                    <span className="slider-value">{config.grain.amount}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={config.grain.amount}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        grain: { ...p.grain, amount: Number(e.target.value) },
                      }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span>Size</span>
                    <span className="slider-value">
                      {config.grain.size.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.1}
                    value={config.grain.size}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        grain: { ...p.grain, size: Number(e.target.value) },
                      }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span>Roughness</span>
                    <span className="slider-value">
                      {config.grain.roughness}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={config.grain.roughness}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        grain: {
                          ...p.grain,
                          roughness: Number(e.target.value),
                        },
                      }))
                    }
                  />
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={config.grain.monochrome}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        grain: { ...p.grain, monochrome: e.target.checked },
                      }))
                    }
                  />
                  Monochrome analog grain
                </label>

                <div className="section">
                  <span className="section-title">Apply Grain To</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={
                        config.grain.target === "photos" ? "active" : ""
                      }
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          grain: { ...p.grain, target: "photos" },
                        }))
                      }
                    >
                      Photos Only
                    </button>
                    <button
                      type="button"
                      className={
                        config.grain.target === "canvas" ? "active" : ""
                      }
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          grain: { ...p.grain, target: "canvas" },
                        }))
                      }
                    >
                      Whole Canvas
                    </button>
                  </div>
                </div>

                <p className="hint-text">
                  In Photoshop, grain is created as a non-destructive 50% gray
                  Soft Light layer so you can tweak or toggle it anytime.
                </p>
              </div>
            )}

            {activeTab === "export" && (
              <div className="section">
                <span className="section-title">Output Mode</span>
                <div className="segmented">
                  <button
                    type="button"
                    className={
                      config.exportConfig.mode === "jpeg" ? "active" : ""
                    }
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        exportConfig: { ...p.exportConfig, mode: "jpeg" },
                      }))
                    }
                  >
                    sRGB JPEG
                  </button>
                  <button
                    type="button"
                    className={
                      config.exportConfig.mode === "psd" ? "active" : ""
                    }
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        exportConfig: { ...p.exportConfig, mode: "psd" },
                      }))
                    }
                  >
                    Layered PSD
                  </button>
                </div>

                {config.exportConfig.mode === "jpeg" && (
                  <>
                    <div className="slider-row">
                      <div className="slider-meta">
                        <span>JPEG Quality</span>
                        <span className="slider-value">
                          {config.exportConfig.jpegQuality}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={100}
                        step={1}
                        value={config.exportConfig.jpegQuality}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            exportConfig: {
                              ...p.exportConfig,
                              jpegQuality: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>

                    <div className="field">
                      <label>Filename Prefix</label>
                      <input
                        type="text"
                        className="text-input"
                        value={config.exportConfig.fileNamePrefix}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            exportConfig: {
                              ...p.exportConfig,
                              fileNamePrefix: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>

                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={config.exportConfig.convertToSrgb}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            exportConfig: {
                              ...p.exportConfig,
                              convertToSrgb: e.target.checked,
                            },
                          }))
                        }
                      />
                      Convert to 8-bit sRGB &amp; embed ICC profile
                    </label>
                  </>
                )}

                <p className="hint-text">
                  Original Photoshop documents stay untouched. Layered PSD mode
                  outputs Smart Objects with non-destructive pane masks.
                </p>
              </div>
            )}
          </div>

          <footer className="export-footer">
            <button
              type="button"
              className="primary-btn"
              disabled={isExporting}
              onClick={handleExport}
            >
              {inUxp
                ? config.exportConfig.mode === "jpeg"
                  ? "Export sRGB JPEG"
                  : "Create Layered PSD"
                : `Download Full-Res JPEG (${layout.canvasWidth}×${layout.canvasHeight})`}
            </button>
            <div className="status-line">{statusMessage}</div>
          </footer>
        </aside>
      </div>
    </div>
  );
}
