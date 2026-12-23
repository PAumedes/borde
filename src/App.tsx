import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { ExportTab } from "./components/ExportTab";
import { FrameTab } from "./components/FrameTab";
import { GrainTab } from "./components/GrainTab";
import { HelpModal } from "./components/HelpModal";
import { LayoutTab } from "./components/LayoutTab";
import { PresetsTab } from "./components/PresetsTab";
import { PreviewCanvas } from "./components/PreviewCanvas";
import {
  assignImportedPhotos,
  findMissingAssignedPanes,
  hasFailedAssignedPhoto,
  reconcilePaneAssignments,
  resolvePaneSourceId,
  rotatePanes,
  swapPanes,
} from "./engine/assignments";
import {
  downloadLayoutAsJpeg,
  sampleMutedColorFromImage,
} from "./engine/canvasRenderer";
import { canExportCanvas, MAX_EXPORT_EDGE, MAX_EXPORT_PIXELS } from "./engine/canvasUtils";
import {
  canUndo,
  createHistory,
  isDefaultConfig,
  pushHistory,
  redoHistory,
  removePhotoFromHistory,
  replacePresentHistory,
  restoreConfigPreservingPhotos,
  undoHistory,
} from "./engine/history";
import {
  isEditableKeyTarget,
  resolveWorkspaceKeyCommand,
} from "./engine/keyboard";
import {
  clamp,
  computeLayout,
  createDefaultConfig,
  getTemplateDef,
  MAX_ZOOM,
  MIN_ZOOM,
} from "./engine/layout";
import {
  applyPresetPreservingPhotos,
  createCustomPreset,
  deleteCustomPreset,
  loadCustomPresets,
  saveCustomPresets,
  type BordePreset,
} from "./engine/presets";
import {
  loadLastConfig,
  loadSavedLocale,
  saveLastConfig,
  saveSavedLocale,
} from "./engine/sessionPrefs";
import type {
  AspectRatioId,
  ExportConfig,
  FrameConfig,
  GrainConfig,
  LayoutConfig,
  PaneState,
  PassePartoutConfig,
  PhotoAsset,
  TemplateId,
} from "./engine/types";
import {
  createTranslator,
  formatStatusMessage,
  type Locale,
  type StatusMessage,
} from "./i18n/translations";
import { createSamplePhotos } from "./preview/samplePhotos";
import {
  isUxpEnvironment,
  listOpenPhotoshopDocuments,
  loadPhotoshopDocumentThumbnails,
  pickUxpLocalPhotos,
  runPhotoshopBuild,
  UnavailablePhotosError,
} from "./uxp/photoshopBridge";

type PanelTab = "layout" | "frame" | "grain" | "presets" | "export";

function detectInitialLocale(): Locale {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get("lang");
    if (paramLang === "es" || paramLang === "en") return paramLang;
    const saved = loadSavedLocale();
    if (saved) return saved;
    if (navigator.language?.toLowerCase().startsWith("es")) return "es";
  } catch {
    // UXP may restrict window.location.search
  }
  return loadSavedLocale() ?? "en";
}

export function App() {
  const inUxp = useMemo(() => isUxpEnvironment(), []);

  const [locale, setLocale] = useState<Locale>(detectInitialLocale);
  const [history, setHistory] = useState(() =>
    createHistory(loadLastConfig() ?? createDefaultConfig())
  );
  const config = history.present;
  const undoAvailable = canUndo(history);
  const canRestore = useMemo(() => !isDefaultConfig(config), [config]);
  const [photos, setPhotos] = useState<PhotoAsset[]>([]);
  const [customPresets, setCustomPresets] = useState<BordePreset[]>(() =>
    loadCustomPresets()
  );
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(
    () => new Set()
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("layout");
  const [selectedPane, setSelectedPane] = useState<number>(0);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(
    null
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const startedDecodeIdsRef = useRef<Set<string>>(new Set());
  const ownedUrlsRef = useRef<Set<string>>(new Set());
  const nextUploadIdRef = useRef(0);

  const t = useMemo(() => createTranslator(locale), [locale]);
  const layout = useMemo(() => computeLayout(config), [config]);
  const browserExportTooLarge = !inUxp && !canExportCanvas(layout.canvasWidth, layout.canvasHeight);
  const browserDecodeFailed = !inUxp && hasFailedAssignedPhoto(
    config.panes, layout.panes.length, config.sourceMode, failedImageIds
  );
  const templateDef = useMemo(
    () => getTemplateDef(config.template),
    [config.template]
  );

  // Sync <html lang> and persist preferred locale
  useEffect(() => {
    saveSavedLocale(locale);
    try {
      document.documentElement.lang = locale;
    } catch {
      // Ignore in restricted hosts
    }
  }, [locale]);

  // Persist last-used framing, grain, and export settings across sessions
  useEffect(() => {
    saveLastConfig(config);
  }, [config]);

  // Revoke any owned blob: Object URLs on unmount
  useEffect(() => {
    const urls = ownedUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const hydratePsThumbnails = useCallback(
    async (docs: PhotoAsset[], isCancelled?: () => boolean) => {
      if (!inUxp || docs.length === 0) return;
      const thumbMap = await loadPhotoshopDocumentThumbnails(docs);
      if (isCancelled?.() || thumbMap.size === 0) return;
      thumbMap.forEach((_, id) => {
        startedDecodeIdsRef.current.delete(id);
      });
      setPhotos((prev) =>
        prev.map((p) => {
          const url = thumbMap.get(p.id);
          return url ? { ...p, previewUrl: url } : p;
        })
      );
    },
    [inUxp]
  );

  // Initialize sample photos in browser preview or open docs in Photoshop UXP
  useEffect(() => {
    let cancelled = false;
    const initialAssets = inUxp
      ? listOpenPhotoshopDocuments()
      : createSamplePhotos();
    if (initialAssets.length === 0) return;

    setPhotos(initialAssets);
    setHistory((prev) =>
      replacePresentHistory(prev, {
        ...prev.present,
        panes: prev.present.panes.map((pane, idx) => ({
          ...pane,
          photoId: initialAssets[idx % initialAssets.length]?.id ?? null,
        })),
      })
    );

    if (inUxp) {
      void hydratePsThumbnails(initialAssets, () => cancelled);
    }

    return () => {
      cancelled = true;
    };
  }, [inUxp, hydratePsThumbnails]);

  // Single-pass image decode per asset (never restarts in-flight decodes)
  useEffect(() => {
    const toLoad = photos.filter(
      (p) => p.previewUrl && !startedDecodeIdsRef.current.has(p.id)
    );
    if (toLoad.length === 0) return;

    toLoad.forEach((asset) => {
      startedDecodeIdsRef.current.add(asset.id);
      const img = new Image();
      img.onload = () => {
        if (!startedDecodeIdsRef.current.has(asset.id)) return;
        setLoadedImages((prev) => {
          const next = new Map(prev);
          next.set(asset.id, img);
          return next;
        });
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setPhotos((prev) =>
            prev.map((p) =>
              p.id === asset.id && p.psDocumentId == null
                ? { ...p, width: img.naturalWidth, height: img.naturalHeight }
                : p
            )
          );
        }
      };
      img.onerror = () => {
        if (!startedDecodeIdsRef.current.has(asset.id)) return;
        setFailedImageIds((prev) => {
          const next = new Set(prev);
          next.add(asset.id);
          return next;
        });
      };
      img.src = asset.previewUrl;
    });
  }, [photos]);

  useEffect(() => {
    if (selectedPane >= templateDef.paneCount) {
      setSelectedPane(0);
    }
  }, [selectedPane, templateDef.paneCount]);

  const commitConfig = useCallback(
    (
      updater: (prev: LayoutConfig) => LayoutConfig,
      coalesceKey?: string
    ) => {
      setHistory((prev) =>
        pushHistory(prev, updater(prev.present), { coalesceKey })
      );
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
  }, []);

  const handleRestore = useCallback(() => {
    if (!canRestore) return;
    commitConfig(restoreConfigPreservingPhotos);
    setSelectedPane(0);
    setStatusMessage({ key: "app.restoredStatus" });
  }, [canRestore, commitConfig]);

  const handleApplyPreset = useCallback(
    (preset: BordePreset) => {
      commitConfig((prev) => applyPresetPreservingPhotos(prev, preset));
      setSelectedPane(0);
      setStatusMessage({
        key: "status.presetApplied",
        params: { name: preset.nameKey ? t(preset.nameKey) : preset.name },
      });
    },
    [commitConfig, t]
  );

  const handleSavePreset = useCallback(
    (name: string) => {
      const created = createCustomPreset(name, config);
      setCustomPresets((prev) => {
        const next = [created, ...prev];
        saveCustomPresets(next);
        return next;
      });
      setStatusMessage({
        key: "status.presetSaved",
        params: { name: created.name },
      });
    },
    [config]
  );

  const handleDeletePreset = useCallback((id: string) => {
    setCustomPresets((prev) => {
      const next = deleteCustomPreset(prev, id);
      saveCustomPresets(next);
      return next;
    });
  }, []);

  // Workspace keyboard shortcuts: Undo/Redo, Arrow pan, +/- zoom, 0 reset, 1..3 panes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableKeyTarget(e.target)) return;
      const isRangeInput =
        (e.target as HTMLElement | null)?.tagName === "INPUT" &&
        (e.target as HTMLInputElement).type === "range";

      const cmd = resolveWorkspaceKeyCommand(e, templateDef.paneCount);
      if (!cmd) return;
      if (isRangeInput && cmd.type === "nudge-pan") return;

      e.preventDefault();
      switch (cmd.type) {
        case "undo":
          handleUndo();
          break;
        case "redo":
          handleRedo();
          break;
        case "select-pane":
          setSelectedPane(cmd.paneIndex);
          break;
        case "reset-pane":
          commitConfig((prev) => ({
            ...prev,
            panes: prev.panes.map((p, i) =>
              i === selectedPane ? { ...p, zoom: 1, panX: 0, panY: 0 } : p
            ),
          }));
          break;
        case "nudge-pan":
          commitConfig(
            (prev) => ({
              ...prev,
              panes: prev.panes.map((p, i) =>
                i === selectedPane
                  ? {
                      ...p,
                      panX: clamp(Number((p.panX + cmd.dx).toFixed(3)), -1, 1),
                      panY: clamp(Number((p.panY + cmd.dy).toFixed(3)), -1, 1),
                    }
                  : p
              ),
            }),
            `pane:${selectedPane}:keypan`
          );
          break;
        case "nudge-zoom":
          commitConfig(
            (prev) => ({
              ...prev,
              panes: prev.panes.map((p, i) =>
                i === selectedPane
                  ? {
                      ...p,
                      zoom: clamp(
                        Number((p.zoom + cmd.delta).toFixed(2)),
                        MIN_ZOOM,
                        MAX_ZOOM
                      ),
                    }
                  : p
              ),
            }),
            `pane:${selectedPane}:keyzoom`
          );
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitConfig, handleRedo, handleUndo, selectedPane, templateDef.paneCount]);

  const patchConfig = useCallback(
    (patch: Partial<LayoutConfig>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig((prev) => ({ ...prev, ...patch }), `config:${keys}`);
    },
    [commitConfig]
  );

  const updatePane = useCallback(
    (index: number, patch: Partial<PaneState>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig(
        (prev) => ({
          ...prev,
          panes: prev.panes.map((p, i) => (i === index ? { ...p, ...patch } : p)),
        }),
        `pane:${index}:${keys}`
      );
    },
    [commitConfig]
  );

  const handleSwapPaneNext = useCallback(() => {
    const count = templateDef.paneCount;
    if (count < 2) return;
    const nextIdx = (selectedPane + 1) % count;
    commitConfig((prev) => ({
      ...prev,
      panes: swapPanes(prev.panes, selectedPane, nextIdx),
    }));
    if (count > 2) {
      setSelectedPane(nextIdx);
    }
  }, [commitConfig, selectedPane, templateDef.paneCount]);

  const handleRotatePanes = useCallback(() => {
    const count = templateDef.paneCount;
    if (count < 2) return;
    commitConfig((prev) => ({
      ...prev,
      panes: rotatePanes(prev.panes, count, "forward"),
    }));
  }, [commitConfig, templateDef.paneCount]);

  const patchFrame = useCallback(
    (patch: Partial<FrameConfig>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig(
        (prev) => ({ ...prev, frame: { ...prev.frame, ...patch } }),
        `frame:${keys}`
      );
    },
    [commitConfig]
  );

  const patchPassePartout = useCallback(
    (patch: Partial<PassePartoutConfig>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig(
        (prev) => ({
          ...prev,
          passePartout: { ...prev.passePartout, ...patch },
        }),
        `passePartout:${keys}`
      );
    },
    [commitConfig]
  );

  const patchGrain = useCallback(
    (patch: Partial<GrainConfig>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig(
        (prev) => ({ ...prev, grain: { ...prev.grain, ...patch } }),
        `grain:${keys}`
      );
    },
    [commitConfig]
  );

  const patchExport = useCallback(
    (patch: Partial<ExportConfig>) => {
      const keys = Object.keys(patch).sort().join(",");
      commitConfig(
        (prev) => ({
          ...prev,
          exportConfig: { ...prev.exportConfig, ...patch },
        }),
        `export:${keys}`
      );
    },
    [commitConfig]
  );

  const handleSelectTemplate = useCallback(
    (id: TemplateId) => {
      const def = getTemplateDef(id);
      commitConfig((prev) => ({
        ...prev,
        template: id,
        splitRatio: def.defaultSplitRatio,
      }));
    },
    [commitConfig]
  );

  const handleSelectAspect = useCallback(
    (id: AspectRatioId) => {
      commitConfig((prev) => ({ ...prev, aspectRatio: id }));
    },
    [commitConfig]
  );

  const importBrowserFiles = useCallback(
    (files: readonly File[], targetPane: number) => {
      if (files.length === 0) return;

      const newAssets: PhotoAsset[] = files.map((file) => {
        const url = URL.createObjectURL(file);
        ownedUrlsRef.current.add(url);
        return {
          id: `upload-${++nextUploadIdRef.current}`,
          name: file.name,
          width: 1080,
          height: 1080,
          previewUrl: url,
        };
      });

      setPhotos((prev) => [...newAssets, ...prev]);
      setSelectedPane(targetPane);
      commitConfig((prev) => ({
        ...prev,
        panes: assignImportedPhotos(
          prev.panes,
          newAssets,
          prev.sourceMode,
          targetPane,
          templateDef.paneCount
        ),
      }));
      setStatusMessage(null);
    },
    [commitConfig, templateDef.paneCount]
  );

  const handleBrowserUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    importBrowserFiles(Array.from(files), selectedPane);
    e.target.value = "";
  };

  const removeBrowserPhoto = (asset: PhotoAsset) => {
    if (!ownedUrlsRef.current.delete(asset.previewUrl)) return;
    URL.revokeObjectURL(asset.previewUrl);
    startedDecodeIdsRef.current.delete(asset.id);
    setLoadedImages((prev) => {
      const next = new Map(prev);
      next.delete(asset.id);
      return next;
    });
    setFailedImageIds((prev) => {
      const next = new Set(prev);
      next.delete(asset.id);
      return next;
    });
    const remaining = photos.filter((photo) => photo.id !== asset.id);
    setPhotos(remaining);
    setHistory((prev) => removePhotoFromHistory(prev, asset.id));
  };

  const handleUxpPickFiles = async () => {
    const picked = await pickUxpLocalPhotos();
    if (picked.length === 0) return;
    setPhotos((prev) => [...picked, ...prev]);
    commitConfig((prev) => ({
      ...prev,
      panes: assignImportedPhotos(
        prev.panes,
        picked,
        prev.sourceMode,
        selectedPane,
        templateDef.paneCount
      ),
    }));
    setStatusMessage({
      key: "status.addedFiles",
      params: { count: picked.length },
    });
  };

  const handleRefreshPsDocs = () => {
    const docs = listOpenPhotoshopDocuments();
    setPhotos((prev) => {
      const nextPhotos = [...docs, ...prev.filter((p) => p.psDocumentId == null)];
      setHistory((hist) =>
        replacePresentHistory(hist, {
          ...hist.present,
          panes: reconcilePaneAssignments(hist.present.panes, nextPhotos),
        })
      );
      return nextPhotos;
    });
    setStatusMessage({
      key: "status.foundDocs",
      params: { count: docs.length },
    });
    void hydratePsThumbnails(docs);
  };

  const handleSwapPanes = () => {
    if (templateDef.paneCount < 2) return;
    commitConfig((prev) => {
      const next = [...prev.panes];
      const nextIdx = (selectedPane + 1) % templateDef.paneCount;
      [next[selectedPane], next[nextIdx]] = [next[nextIdx], next[selectedPane]];
      return { ...prev, panes: next };
    });
  };

  const handleEyedropper = () => {
    const activePhotoId = resolvePaneSourceId(
      config.panes,
      selectedPane,
      config.sourceMode
    );
    const img = activePhotoId ? loadedImages.get(activePhotoId) : undefined;
    if (!img) {
      setStatusMessage({ key: "status.needPreviewImage" });
      return;
    }
    const sampled = sampleMutedColorFromImage(img);
    patchConfig({ backgroundColor: sampled });
    setStatusMessage({
      key: "status.sampledColor",
      params: { hex: sampled },
    });
  };

  const hasPendingAssignedBrowserImages = (): boolean => {
    const visibleCount = templateDef.paneCount;
    for (let i = 0; i < visibleCount; i++) {
      const sourceId = resolvePaneSourceId(config.panes, i, config.sourceMode);
      if (sourceId && !loadedImages.has(sourceId) && !failedImageIds.has(sourceId)) {
        return true;
      }
    }
    return false;
  };

  const handleExport = async () => {
    if (!inUxp) {
      if (browserDecodeFailed) return;
      const missing = findMissingAssignedPanes(
        config.panes, layout.panes.length, config.sourceMode, photos
      );
      if (missing.length > 0) {
        setStatusMessage({ key: "status.failedAssignedPhoto" });
        return;
      }
      if (hasPendingAssignedBrowserImages()) {
        setStatusMessage({ key: "status.imagesPending" });
        return;
      }
    }

    setIsExporting(true);
    setStatusMessage({ key: "status.exporting" });
    try {
      if (inUxp) {
        const res = await runPhotoshopBuild(config, photos);
        if (res.outcome === "cancelled") {
          setStatusMessage({ key: "status.psCancelled" });
        } else if (
          (res.outcome === "exported-srgb-jpeg" || res.outcome === "exported-jpeg") &&
          (res.slideCount ?? 1) > 1
        ) {
          setStatusMessage({
            key: "status.psExportedCarousel",
            params: {
              n: res.slideCount ?? 1,
              width: res.width,
              height: res.height,
            },
          });
        } else if (res.outcome === "exported-srgb-jpeg") {
          setStatusMessage({
            key: "status.psExportedSrgbJpeg",
            params: { width: res.width, height: res.height },
          });
        } else if (res.outcome === "exported-jpeg") {
          setStatusMessage({
            key: "status.psExportedJpeg",
            params: { width: res.width, height: res.height },
          });
        } else {
          setStatusMessage({
            key: "status.psCreatedPsd",
            params: { width: res.width, height: res.height },
          });
        }
      } else {
        const result = await downloadLayoutAsJpeg(config, loadedImages);
        if (result.slideCount > 1) {
          setStatusMessage({
            key: "status.downloadedCarousel",
            params: {
              n: result.slideCount,
              width: layout.slideWidth,
              height: layout.canvasHeight,
            },
          });
        } else {
          setStatusMessage({
            key: "status.downloaded",
            params: { filename: result.filenames[0] ?? "borde.jpg" },
          });
        }
      }
    } catch (err) {
      if (err instanceof UnavailablePhotosError) {
        setStatusMessage({ key: "status.unavailablePhotos", params: { panes: err.panes.join(", ") } });
      } else {
        console.error("Borde export failed", err);
        setStatusMessage({ key: "status.exportFailedGeneric" });
      }
    } finally {
      setIsExporting(false);
    }
  };

  const exportLabel = inUxp
    ? config.exportConfig.mode === "jpeg"
      ? layout.slideCount > 1
        ? t("export.cta.uxpCarouselJpeg", { n: layout.slideCount })
        : config.exportConfig.convertToSrgb
          ? t("export.cta.uxpSrgbJpeg")
          : t("export.cta.uxpJpeg")
      : t("export.cta.uxpPsd")
    : layout.slideCount > 1
      ? t("export.cta.browserCarousel", {
          n: layout.slideCount,
          width: layout.slideWidth,
          height: layout.canvasHeight,
        })
      : t("export.cta.browser", {
          width: layout.canvasWidth,
          height: layout.canvasHeight,
        });

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <svg
            className="brand-mark"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <rect x="4" y="4" width="56" height="56" rx="12" fill="#181818" stroke="#3A3A3A" strokeWidth="2.5" />
            <rect x="14" y="12" width="36" height="40" rx="2.5" fill="#F6F4EF" />
            <rect x="18" y="16" width="28" height="26" rx="1" fill="#181818" />
            <rect x="25" y="46" width="14" height="2" rx="1" fill="#B5B0A6" />
          </svg>
          <span className="brand-title">{t("app.title")}</span>
          <span className="badge">
            {inUxp ? t("app.badge.uxp") : t("app.badge.browser")}
          </span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="secondary-btn"
            disabled={!undoAvailable}
            onClick={handleUndo}
            title={t("app.undoTitle")}
            aria-label={t("app.undoTitle")}
          >
            ↩ {t("app.undo")}
          </button>
          <button
            type="button"
            className="secondary-btn"
            disabled={!canRestore}
            onClick={handleRestore}
            title={t("app.restoreTitle")}
            aria-label={t("app.restoreTitle")}
          >
            ↺ {t("app.restore")}
          </button>
          <span className="dims-pill">
            {layout.canvasWidth} × {layout.canvasHeight} px
          </span>
          <div className="segmented lang-toggle" aria-label="Language">
            <button
              type="button"
              className={locale === "en" ? "active" : ""}
              aria-pressed={locale === "en"}
              onClick={() => setLocale("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={locale === "es" ? "active" : ""}
              aria-pressed={locale === "es"}
              onClick={() => setLocale("es")}
            >
              ES
            </button>
          </div>
          {!inUxp && (
            <a
              href="https://github.com/PAumedes/borde/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="secondary-btn"
              title={t("app.downloadPluginTitle")}
            >
              ↓ {t("app.downloadPlugin")}
            </a>
          )}
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setHelpOpen(true)}
          >
            {t("app.help")}
          </button>
        </div>
      </header>

      <div className="workspace">
        <PreviewCanvas
          config={config}
          layout={layout}
          paneCount={templateDef.paneCount}
          selectedPane={selectedPane}
          loadedImages={loadedImages}
          layoutOnlyPreview={inUxp && layout.panes.some((_, index) => {
            const id = resolvePaneSourceId(config.panes, index, config.sourceMode);
            return id != null && !loadedImages.has(id);
          })}
          onSelectPane={setSelectedPane}
          onUpdatePane={updatePane}
          onSwapPanes={handleSwapPanes}
          onDropFiles={!inUxp ? importBrowserFiles : undefined}
          t={t}
        />

        <aside className="controls-column">
          <nav className="nav-tabs" aria-label="Plugin sections">
            {(
              [
                ["layout", t("tabs.layout")],
                ["frame", t("tabs.frame")],
                ["grain", t("tabs.grain")],
                ["presets", t("tabs.presets")],
                ["export", t("tabs.export")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`nav-tab ${activeTab === id ? "active" : ""}`}
                aria-pressed={activeTab === id}
                onClick={() => setActiveTab(id)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="controls-scroll">
            {activeTab === "layout" && (
              <LayoutTab
                config={config}
                templateDef={templateDef}
                selectedPane={selectedPane}
                photos={photos}
                failedImageIds={failedImageIds}
                inUxp={inUxp}
                onPatchConfig={patchConfig}
                onSelectTemplate={handleSelectTemplate}
                onSelectAspect={handleSelectAspect}
                onUpdatePane={updatePane}
                onSwapPaneNext={handleSwapPaneNext}
                onRotatePanes={handleRotatePanes}
                onBrowserUpload={handleBrowserUpload}
                onRefreshPsDocs={handleRefreshPsDocs}
                onPickUxpFiles={handleUxpPickFiles}
                onRemoveBrowserPhoto={removeBrowserPhoto}
                t={t}
              />
            )}

            {activeTab === "presets" && (
              <PresetsTab
                config={config}
                customPresets={customPresets}
                onApplyPreset={handleApplyPreset}
                onSavePreset={handleSavePreset}
                onDeletePreset={handleDeletePreset}
                t={t}
              />
            )}

            {activeTab === "frame" && (
              <FrameTab
                config={config}
                layout={layout}
                paneCount={templateDef.paneCount}
                selectedPane={selectedPane}
                inUxp={inUxp}
                onPatchFrame={patchFrame}
                onUpdatePane={updatePane}
                onPatchPassePartout={patchPassePartout}
                onChangeBackground={(hex) =>
                  patchConfig({ backgroundColor: hex })
                }
                onEyedropper={handleEyedropper}
                t={t}
              />
            )}

            {activeTab === "grain" && (
              <GrainTab
                grain={config.grain}
                onPatchGrain={patchGrain}
                t={t}
              />
            )}

            {activeTab === "export" && (
              <ExportTab
                exportConfig={config.exportConfig}
                inUxp={inUxp}
                onPatchExport={patchExport}
                t={t}
              />
            )}
          </div>

          <footer className="export-footer">
            <button
              type="button"
              className="primary-btn"
              disabled={isExporting || browserExportTooLarge}
              onClick={handleExport}
            >
              {exportLabel}
            </button>
            <div className="status-line" role="status" aria-live="polite">
              {browserDecodeFailed
                ? t("status.failedAssignedPhoto")
                : browserExportTooLarge
                ? t("status.browserExportLimit", {
                    edge: MAX_EXPORT_EDGE, mp: MAX_EXPORT_PIXELS / 1_000_000,
                  })
                : formatStatusMessage(statusMessage, t)}
            </div>
          </footer>
        </aside>
      </div>

      <HelpModal
        open={helpOpen}
        locale={locale}
        onClose={() => setHelpOpen(false)}
        t={t}
      />
    </div>
  );
}
