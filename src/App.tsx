import {
  useCallback,
  useEffect,
  useMemo,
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

  const t = useMemo(() => createTranslator(locale), [locale]);
  const layout = useMemo(() => computeLayout(config), [config]);
  const templateDef = useMemo(
    () => getTemplateDef(config.template),
    [config.template]
  );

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

  // Load preview HTMLImageElement objects whenever photos change
  useEffect(() => {
    let cancelled = false;
    const toLoad = photos.filter((p) => p.previewUrl && !loadedImages.has(p.id));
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
      const id = `upload-${Date.now()}-${idx}`;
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
      return { id, name: file.name, width: 1080, height: 1080, previewUrl: url };
    });

    setPhotos((prev) => [...newAssets, ...prev]);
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
    setStatusMessage(t("status.loadedPhotos", { count: newAssets.length }));
    e.target.value = "";
  };

  const handleUxpPickFiles = async () => {
    const picked = await pickUxpLocalPhotos();
    if (picked.length === 0) return;
    setPhotos((prev) => [...picked, ...prev]);
    updatePane(selectedPane, { photoId: picked[0].id });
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

  const handleExport = async () => {
    setIsExporting(true);
    setStatusMessage(t("status.exporting"));
    try {
      if (inUxp) {
        const res = await runPhotoshopBuild(config, photos);
        setStatusMessage(res.status);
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
      ? t("export.cta.uxpJpeg")
      : t("export.cta.uxpPsd")
    : t("export.cta.browser", {
        width: layout.canvasWidth,
        height: layout.canvasHeight,
      });

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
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
              onClick={() => setLocale("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={locale === "es" ? "active" : ""}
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
            <div className="status-line">{statusMessage}</div>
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
