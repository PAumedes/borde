import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { ASPECT_RATIO_PRESETS, TEMPLATES } from "../engine/layout";
import {
  BUILT_IN_PRESETS,
  findMatchingPresetId,
  type BordePreset,
} from "../engine/presets";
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
  customPresets: readonly BordePreset[];
  inUxp: boolean;
  onPatchConfig: (patch: Partial<LayoutConfig>) => void;
  onApplyPreset: (preset: BordePreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onShareLook?: () => void;
  onSelectTemplate: (id: TemplateId) => void;
  onSelectAspect: (id: AspectRatioId) => void;
  onUpdatePane: (index: number, patch: Partial<PaneState>) => void;
  onBrowserUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onRefreshPsDocs: () => void;
  onPickUxpFiles: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function LayoutTab({
  config,
  templateDef,
  selectedPane,
  photos,
  customPresets,
  inUxp,
  onPatchConfig,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onShareLook,
  onSelectTemplate,
  onSelectAspect,
  onUpdatePane,
  onBrowserUpload,
  onRefreshPsDocs,
  onPickUxpFiles,
  t,
}: LayoutTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState("");
  const targetPaneIdx = config.sourceMode === "single" ? 0 : selectedPane;
  const activePresetId = useMemo(
    () => findMatchingPresetId(config, [...BUILT_IN_PRESETS, ...customPresets]),
    [config, customPresets]
  );

  const handleConfirmSavePreset = () => {
    const trimmed = presetNameDraft.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetNameDraft("");
    setSavingPreset(false);
  };

  return (
    <>
      <div className="section">
        <div className="section-header">
          <span className="section-title">{t("preset.title")}</span>
          <div className="action-row">
            {!inUxp && onShareLook && (
              <button
                type="button"
                className="secondary-btn"
                title={t("preset.shareTitle")}
                onClick={onShareLook}
              >
                {t("preset.share")}
              </button>
            )}
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setSavingPreset((open) => !open)}
            >
              {t("preset.save")}
            </button>
          </div>
        </div>

        {savingPreset && (
          <div className="preset-save-row">
            <input
              type="text"
              className="text-input"
              maxLength={32}
              placeholder={t("preset.namePlaceholder")}
              value={presetNameDraft}
              onChange={(e) => setPresetNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirmSavePreset();
                if (e.key === "Escape") setSavingPreset(false);
              }}
              autoFocus
            />
            <button
              type="button"
              className="secondary-btn"
              disabled={!presetNameDraft.trim()}
              onClick={handleConfirmSavePreset}
            >
              {t("preset.saveConfirm")}
            </button>
          </div>
        )}

        <div className="preset-strip">
          {BUILT_IN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`pill-btn ${activePresetId === preset.id ? "active" : ""}`}
              aria-pressed={activePresetId === preset.id}
              onClick={() => onApplyPreset(preset)}
            >
              {preset.nameKey ? t(preset.nameKey) : preset.name}
            </button>
          ))}
          {customPresets.map((preset) => (
            <span key={preset.id} className="preset-chip">
              <button
                type="button"
                className={`pill-btn ${activePresetId === preset.id ? "active" : ""}`}
                aria-pressed={activePresetId === preset.id}
                onClick={() => onApplyPreset(preset)}
              >
                {preset.name}
              </button>
              <button
                type="button"
                className="preset-delete-btn"
                title={t("preset.deleteTitle")}
                aria-label={`${t("preset.deleteTitle")}: ${preset.name}`}
                onClick={() => onDeletePreset(preset.id)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">{t("layout.aspectRatio")}</span>
          <div className="segmented scale-toggle">
            <button
              type="button"
              className={config.scale === 1 ? "active" : ""}
              onClick={() => onPatchConfig({ scale: 1 })}
            >
              1×
            </button>
            <button
              type="button"
              className={config.scale === 2 ? "active" : ""}
              onClick={() => onPatchConfig({ scale: 2 })}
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
              onClick={() => onSelectAspect(preset.id)}
              title={preset.description}
            >
              {preset.shortLabel}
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
              <button
                key={photo.id}
                type="button"
                className={`photo-thumb ${isAssigned ? "active" : ""}`}
                onClick={() => onUpdatePane(targetPaneIdx, { photoId: photo.id })}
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
  );
}
