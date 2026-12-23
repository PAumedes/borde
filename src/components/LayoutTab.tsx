import { useRef, type ChangeEvent } from "react";
import {
  ASPECT_RATIO_PRESETS,
  MAX_CAROUSEL_SLIDES,
  MIN_CAROUSEL_SLIDES,
  TEMPLATES,
} from "../engine/layout";
import type {
  AspectRatioId,
  LayoutConfig,
  PaneState,
  PhotoAsset,
  TemplateDefinition,
  TemplateId,
} from "../engine/types";
import type { TranslationKey } from "../i18n/translations";
import { ResettableSlider } from "./ResettableSlider";
import { TemplateIcon } from "./TemplateIcon";

interface LayoutTabProps {
  config: LayoutConfig;
  templateDef: TemplateDefinition;
  selectedPane: number;
  photos: PhotoAsset[];
  failedImageIds: ReadonlySet<string>;
  inUxp: boolean;
  onPatchConfig: (patch: Partial<LayoutConfig>) => void;
  onSelectTemplate: (id: TemplateId) => void;
  onSelectAspect: (id: AspectRatioId) => void;
  onUpdatePane: (index: number, patch: Partial<PaneState>) => void;
  onSwapPaneNext: () => void;
  onRotatePanes: () => void;
  onBrowserUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onRefreshPsDocs: () => void;
  onPickUxpFiles: () => void;
  onRemoveBrowserPhoto: (photo: PhotoAsset) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function LayoutTab({
  config,
  templateDef,
  selectedPane,
  photos,
  failedImageIds,
  inUxp,
  onPatchConfig,
  onSelectTemplate,
  onSelectAspect,
  onUpdatePane,
  onSwapPaneNext,
  onRotatePanes,
  onBrowserUpload,
  onRefreshPsDocs,
  onPickUxpFiles,
  onRemoveBrowserPhoto,
  t,
}: LayoutTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const targetPaneIdx = config.sourceMode === "single" ? 0 : selectedPane;

  return (
    <>
      <div className="section">
        <div className="section-header">
          <span className="section-title">{t("layout.aspectRatio")}</span>
        </div>

        <div className="pill-grid">
          {ASPECT_RATIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`pill-btn ${config.aspectRatio === preset.id ? "active" : ""}`}
              onClick={() => onSelectAspect(preset.id)}
              title={t(`layout.aspect.${preset.id}`)}
            >
              {preset.id === "custom" ? t("layout.custom") : preset.shortLabel}
            </button>
          ))}
        </div>

        {config.aspectRatio === "custom" && (
          <div className="inline-inputs">
            <div className="field">
              <label>{t("layout.widthPx")}</label>
              <input
                type="number"
                className="text-input"
                min={200}
                max={6000}
                value={config.customWidth}
                onChange={(e) =>
                  onPatchConfig({ customWidth: Number(e.target.value) || 1080 })
                }
              />
            </div>
            <div className="field">
              <label>{t("layout.heightPx")}</label>
              <input
                type="number"
                className="text-input"
                min={200}
                max={6000}
                value={config.customHeight}
                onChange={(e) =>
                  onPatchConfig({
                    customHeight: Number(e.target.value) || 1350,
                  })
                }
              />
            </div>
          </div>
        )}

        <div className="field" style={{ marginTop: 10 }}>
          <label>
            <span>{t("layout.carouselSlides")}</span>
            <span className="value">
              {config.carouselSlides <= 1
                ? t("layout.carouselSingle")
                : t("layout.carouselCount", { n: config.carouselSlides })}
            </span>
          </label>
          <ResettableSlider
            min={MIN_CAROUSEL_SLIDES}
            max={MAX_CAROUSEL_SLIDES}
            step={1}
            value={config.carouselSlides}
            defaultValue={1}
            onChange={(carouselSlides) =>
              onPatchConfig({ carouselSlides })
            }
            resetHint={t("slider.doubleClickReset")}
          />
        </div>
      </div>

      <div className="section">
        <span className="section-title">{t("layout.photoMode")}</span>
        <div className="segmented">
          <button
            type="button"
            className={config.sourceMode === "multi" ? "active" : ""}
            onClick={() => onPatchConfig({ sourceMode: "multi" })}
          >
            {t("layout.multiPhoto")}
          </button>
          <button
            type="button"
            className={config.sourceMode === "single" ? "active" : ""}
            onClick={() => onPatchConfig({ sourceMode: "single" })}
          >
            {t("layout.singlePhoto")}
          </button>
        </div>
      </div>

      <div className="section">
        <span className="section-title">{t("layout.template")}</span>
        <div className="template-grid">
          {TEMPLATES.map((tpl) => {
            const labelKey = `template.${tpl.id}` as TranslationKey;
            const localizedLabel = t(labelKey);
            return (
              <button
                key={tpl.id}
                type="button"
                className={`template-card ${config.template === tpl.id ? "active" : ""}`}
                onClick={() => onSelectTemplate(tpl.id)}
                title={localizedLabel}
              >
                <TemplateIcon id={tpl.id} />
                <span className="template-label">{localizedLabel}</span>
              </button>
            );
          })}
        </div>

        {templateDef.supportsSplitRatio && (
          <div className="slider-row">
            <div className="slider-meta">
              <span>{t("layout.splitProportion")}</span>
              <span className="slider-value">
                {Math.round(config.splitRatio * 100)} /{" "}
                {Math.round((1 - config.splitRatio) * 100)}
              </span>
            </div>
            <ResettableSlider
              min={0.25}
              max={0.75}
              step={0.01}
              value={config.splitRatio}
              defaultValue={templateDef.defaultSplitRatio}
              resetHint={t("slider.doubleClickReset")}
              onChange={(splitRatio) => onPatchConfig({ splitRatio })}
            />
          </div>
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">
            {config.sourceMode === "single"
              ? t("layout.sourcePhoto")
              : t("layout.photoForPane", { n: selectedPane + 1 })}
          </span>
          <div className="action-row">
            {config.sourceMode === "multi" && templateDef.paneCount > 1 && (
              <>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={onSwapPaneNext}
                  title={t("layout.swapPanesTitle", {
                    a: selectedPane + 1,
                    b: ((selectedPane + 1) % templateDef.paneCount) + 1,
                  })}
                >
                  {t("layout.swapPanes")}
                </button>
                {templateDef.paneCount > 2 && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={onRotatePanes}
                    title={t("layout.rotatePanesTitle")}
                  >
                    {t("layout.rotatePanes")}
                  </button>
                )}
              </>
            )}
            {inUxp ? (
              <>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={onRefreshPsDocs}
                >
                  {t("layout.openDocs")}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={onPickUxpFiles}
                >
                  {t("layout.addFile")}
                </button>
              </>
            ) : (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden-input"
                  onChange={onBrowserUpload}
                />
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t("layout.uploadPhotos")}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="photo-strip">
          {photos.map((photo) => {
            const isAssigned = config.panes[targetPaneIdx]?.photoId === photo.id;
            return (
              <div key={photo.id}>
                <button
                  type="button"
                  className={`photo-thumb ${isAssigned ? "active" : ""}`}
                  onClick={() => onUpdatePane(targetPaneIdx, { photoId: photo.id })}
                  title={`${photo.name} (${photo.width}×${photo.height})`}
                >
                  {!inUxp && failedImageIds.has(photo.id) ? (
                    <div className="photo-thumb-placeholder">{t("layout.photoDecodeFailed")}</div>
                  ) : photo.previewUrl ? (
                    <img src={photo.previewUrl} alt={photo.name} />
                  ) : (
                    <div className="photo-thumb-placeholder">PSD</div>
                  )}
                  <span className="photo-thumb-name">{photo.name}</span>
                </button>
                {!inUxp && photo.previewUrl.startsWith("blob:") && (
                  <button type="button" className="secondary-btn"
                    aria-label={t("layout.removeNamedPhoto", { name: photo.name })}
                    onClick={() => onRemoveBrowserPhoto(photo)}>
                    {t("layout.removePhoto")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
