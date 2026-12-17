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
import { PreviewCanvas } from "./components/PreviewCanvas";
import {
  downloadLayoutAsJpeg,
  sampleMutedColorFromImage,
} from "./engine/canvasRenderer";
import {
  computeLayout,
  createDefaultConfig,
  getTemplateDef,
} from "./engine/layout";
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
import { createTranslator, type Locale } from "./i18n/translations";
import { createSamplePhotos } from "./preview/samplePhotos";
import {
  isUxpEnvironment,
  listOpenPhotoshopDocuments,
  pickUxpLocalPhotos,
  runPhotoshopBuild,
} from "./uxp/photoshopBridge";

type PanelTab = "layout" | "frame" | "grain" | "export";

function detectInitialLocale(): Locale {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get("lang");
    if (paramLang === "es" || paramLang === "en") return paramLang;
    if (navigator.language?.toLowerCase().startsWith("es")) return "es";
  } catch {
    // UXP may restrict window.location.search
  }
  return "en";
}

function assignImportedPhotos(
  prev: LayoutConfig,
  newAssets: PhotoAsset[],
  selectedPane: number,
  paneCount: number
): LayoutConfig {
  if (newAssets.length === 0) return prev;
  const nextPanes = [...prev.panes];
  if (prev.sourceMode === "single") {
    nextPanes[0] = { ...nextPanes[0], photoId: newAssets[0].id };
    return { ...prev, panes: nextPanes };
  }

  const visibleCount = Math.max(1, Math.min(paneCount, nextPanes.length));
  const startIdx = selectedPane < visibleCount ? selectedPane : 0;
  const assignCount = Math.min(newAssets.length, visibleCount);
  for (let i = 0; i < assignCount; i++) {
    const targetIdx = (startIdx + i) % visibleCount;
    nextPanes[targetIdx] = { ...nextPanes[targetIdx], photoId: newAssets[i].id };
  }
  return { ...prev, panes: nextPanes };
}

export function App() {
  const inUxp = useMemo(() => isUxpEnvironment(), []);

  const [locale, setLocale] = useState<Locale>(detectInitialLocale);
  const [config, setConfig] = useState<LayoutConfig>(createDefaultConfig);
  const [photos, setPhotos] = useState<PhotoAsset[]>([]);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("layout");
  const [selectedPane, setSelectedPane] = useState<number>(0);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const startedDecodeIdsRef = useRef<Set<string>>(new Set());
  const ownedUrlsRef = useRef<Set<string>>(new Set());

  const t = useMemo(() => createTranslator(locale), [locale]);
  const layout = useMemo(() => computeLayout(config), [config]);
  const templateDef = useMemo(
    () => getTemplateDef(config.template),
    [config.template]
  );

  // Sync <html lang> with active locale
  useEffect(() => {
    try {
      document.documentElement.lang = locale;
    } catch {
      // Ignore in restricted hosts
    }
  }, [locale]);

  // Revoke any owned blob: Object URLs on unmount
  useEffect(() => {
    const urls = ownedUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  // Initialize sample photos in browser preview or open docs in Photoshop UXP
  useEffect(() => {
    const initialAssets = inUxp
      ? listOpenPhotoshopDocuments()
      : createSamplePhotos();
    if (initialAssets.length === 0) return;

    setPhotos(initialAssets);
    setConfig((prev) => ({
      ...prev,
      panes: prev.panes.map((pane, idx) => ({
        ...pane,
        photoId: initialAssets[idx % initialAssets.length]?.id ?? null,
      })),
    }));
  }, [inUxp]);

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
        setLoadedImages((prev) => {
          const next = new Map(prev);
          next.set(asset.id, img);
          return next;
        });
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setPhotos((prev) =>
            prev.map((p) =>
              p.id === asset.id
                ? { ...p, width: img.naturalWidth, height: img.naturalHeight }
                : p
            )
          );
        }
      };
      img.onerror = () => {
        startedDecodeIdsRef.current.delete(asset.id);
      };
      img.src = asset.previewUrl;
    });
  }, [photos]);

  useEffect(() => {
    if (selectedPane >= templateDef.paneCount) {
      setSelectedPane(0);
    }
  }, [selectedPane, templateDef.paneCount]);

  const patchConfig = useCallback((patch: Partial<LayoutConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePane = useCallback((index: number, patch: Partial<PaneState>) => {
    setConfig((prev) => ({
      ...prev,
      panes: prev.panes.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  }, []);

  const patchFrame = useCallback((patch: Partial<FrameConfig>) => {
    setConfig((prev) => ({ ...prev, frame: { ...prev.frame, ...patch } }));
  }, []);

  const patchPassePartout = useCallback((patch: Partial<PassePartoutConfig>) => {
    setConfig((prev) => ({
      ...prev,
      passePartout: { ...prev.passePartout, ...patch },
    }));
  }, []);

  const patchGrain = useCallback((patch: Partial<GrainConfig>) => {
    setConfig((prev) => ({ ...prev, grain: { ...prev.grain, ...patch } }));
  }, []);

  const patchExport = useCallback((patch: Partial<ExportConfig>) => {
    setConfig((prev) => ({
      ...prev,
      exportConfig: { ...prev.exportConfig, ...patch },
    }));
  }, []);

  const handleSelectTemplate = useCallback((id: TemplateId) => {
    const def = getTemplateDef(id);
    setConfig((prev) => ({
      ...prev,
      template: id,
      splitRatio: def.defaultSplitRatio,
    }));
  }, []);

  const handleSelectAspect = useCallback((id: AspectRatioId) => {
    setConfig((prev) => ({ ...prev, aspectRatio: id }));
  }, []);

  const handleBrowserUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newAssets: PhotoAsset[] = Array.from(files).map((file, idx) => {
      const url = URL.createObjectURL(file);
      ownedUrlsRef.current.add(url);
      return {
        id: `upload-${Date.now()}-${idx}`,
        name: file.name,
        width: 1080,
        height: 1080,
        previewUrl: url,
        ownsObjectUrl: true,
      };
    });

    setPhotos((prev) => [...newAssets, ...prev]);
    setConfig((prev) =>
      assignImportedPhotos(prev, newAssets, selectedPane, templateDef.paneCount)
    );
    setStatusMessage(t("status.loadedPhotos", { count: newAssets.length }));
    e.target.value = "";
  };

  const handleUxpPickFiles = async () => {
    const picked = await pickUxpLocalPhotos();
    if (picked.length === 0) return;
    setPhotos((prev) => [...picked, ...prev]);
    setConfig((prev) =>
      assignImportedPhotos(prev, picked, selectedPane, templateDef.paneCount)
    );
    setStatusMessage(t("status.addedFiles", { count: picked.length }));
  };

  const handleRefreshPsDocs = () => {
    const docs = listOpenPhotoshopDocuments();
    setPhotos((prev) => [...docs, ...prev.filter((p) => p.psDocumentId == null)]);
    setStatusMessage(t("status.foundDocs", { count: docs.length }));
  };

  const handleSwapPanes = () => {
    if (templateDef.paneCount < 2) return;
    setConfig((prev) => {
      const next = [...prev.panes];
      const nextIdx = (selectedPane + 1) % templateDef.paneCount;
      [next[selectedPane], next[nextIdx]] = [next[nextIdx], next[selectedPane]];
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
      setStatusMessage(t("status.needPreviewImage"));
      return;
    }
    const sampled = sampleMutedColorFromImage(img);
    patchConfig({ backgroundColor: sampled });
    setStatusMessage(t("status.sampledColor", { hex: sampled }));
  };

  const hasPendingAssignedBrowserImages = (): boolean => {
    const visibleCount = templateDef.paneCount;
    for (let i = 0; i < visibleCount; i++) {
      const sourceId =
        config.sourceMode === "single"
          ? config.panes[0]?.photoId
          : config.panes[i]?.photoId;
      if (sourceId && !loadedImages.has(sourceId)) {
        return true;
      }
    }
    return false;
  };

  const handleExport = async () => {
    if (!inUxp && hasPendingAssignedBrowserImages()) {
      setStatusMessage(t("status.imagesPending"));
      return;
    }

    setIsExporting(true);
    setStatusMessage(t("status.exporting"));
    try {
      if (inUxp) {
        const res = await runPhotoshopBuild(config, photos);
        if (res.outcome === "cancelled") {
          setStatusMessage(t("status.psCancelled"));
        } else if (res.outcome === "exported-srgb-jpeg") {
          setStatusMessage(
            t("status.psExportedSrgbJpeg", {
              width: res.width,
              height: res.height,
            })
          );
        } else if (res.outcome === "exported-jpeg") {
          setStatusMessage(
            t("status.psExportedJpeg", {
              width: res.width,
              height: res.height,
            })
          );
        } else {
          setStatusMessage(
            t("status.psCreatedPsd", {
              width: res.width,
              height: res.height,
            })
          );
        }
      } else {
        const filename = downloadLayoutAsJpeg(config, loadedImages);
        setStatusMessage(t("status.downloaded", { filename }));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(t("status.exportFailed", { message }));
    } finally {
      setIsExporting(false);
    }
  };

  const exportLabel = inUxp
    ? config.exportConfig.mode === "jpeg"
      ? config.exportConfig.convertToSrgb
        ? t("export.cta.uxpSrgbJpeg")
        : t("export.cta.uxpJpeg")
      : t("export.cta.uxpPsd")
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
          onSelectPane={setSelectedPane}
          onUpdatePane={updatePane}
          onSwapPanes={handleSwapPanes}
          t={t}
        />

        <aside className="controls-column">
          <nav className="nav-tabs" aria-label="Plugin sections">
            {(
              [
                ["layout", t("tabs.layout")],
                ["frame", t("tabs.frame")],
                ["grain", t("tabs.grain")],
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
                inUxp={inUxp}
                onPatchConfig={patchConfig}
                onSelectTemplate={handleSelectTemplate}
                onSelectAspect={handleSelectAspect}
                onUpdatePane={updatePane}
                onBrowserUpload={handleBrowserUpload}
                onRefreshPsDocs={handleRefreshPsDocs}
                onPickUxpFiles={handleUxpPickFiles}
                t={t}
              />
            )}

            {activeTab === "frame" && (
              <FrameTab
                config={config}
                layout={layout}
                paneCount={templateDef.paneCount}
                inUxp={inUxp}
                onPatchFrame={patchFrame}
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
              disabled={isExporting}
              onClick={handleExport}
            >
              {exportLabel}
            </button>
            <div className="status-line" role="status" aria-live="polite">
              {statusMessage}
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
