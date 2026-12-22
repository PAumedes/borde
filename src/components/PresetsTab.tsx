import { useMemo, useState } from "react";
import {
  BUILT_IN_PRESETS,
  findMatchingPresetId,
  type BordePreset,
} from "../engine/presets";
import type { LayoutConfig } from "../engine/types";
import type { TranslationKey } from "../i18n/translations";
import { PresetPreviewThumb } from "./PresetPreviewThumb";

interface PresetsTabProps {
  config: LayoutConfig;
  customPresets: readonly BordePreset[];
  onApplyPreset: (preset: BordePreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function PresetsTab({
  config,
  customPresets,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  t,
}: PresetsTabProps) {
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState("");

  const activePresetId = useMemo(
    () => findMatchingPresetId(config, [...BUILT_IN_PRESETS, ...customPresets]),
    [config, customPresets]
  );

  const handleConfirmSave = () => {
    const trimmed = presetNameDraft.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetNameDraft("");
    setSavingPreset(false);
  };

  const renderMeta = (preset: BordePreset) => {
    const aspect =
      preset.settings.aspectRatio === "custom"
        ? `${preset.settings.customWidth}×${preset.settings.customHeight}`
        : preset.settings.aspectRatio;
    const frameKey = `frame.style.${preset.settings.frame.style}` as TranslationKey;
    return `${aspect} · ${t(frameKey)}`;
  };

  return (
    <>
      <div className="section">
        <div className="section-header">
          <span className="section-title">{t("preset.curated")}</span>
        </div>

        <div className="preset-card-grid">
          {BUILT_IN_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            const title = preset.nameKey ? t(preset.nameKey) : preset.name;
            return (
              <button
                key={preset.id}
                type="button"
                className={`preset-card ${isActive ? "active" : ""}`}
                aria-pressed={isActive}
                onClick={() => onApplyPreset(preset)}
              >
                <PresetPreviewThumb preset={preset} />
                <div className="preset-card-body">
                  <span className="preset-card-name">{title}</span>
                  <span className="preset-card-meta">{renderMeta(preset)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">{t("preset.saved")}</span>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setSavingPreset((open) => !open)}
          >
            {t("preset.save")}
          </button>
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
                if (e.key === "Enter") handleConfirmSave();
                if (e.key === "Escape") setSavingPreset(false);
              }}
              autoFocus
            />
            <button
              type="button"
              className="secondary-btn"
              disabled={!presetNameDraft.trim()}
              onClick={handleConfirmSave}
            >
              {t("preset.saveConfirm")}
            </button>
          </div>
        )}

        {customPresets.length === 0 ? (
          <p className="preset-empty-hint">{t("preset.emptySaved")}</p>
        ) : (
          <div className="preset-card-grid">
            {customPresets.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <div key={preset.id} className="preset-card-wrap">
                  <button
                    type="button"
                    className={`preset-card ${isActive ? "active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => onApplyPreset(preset)}
                  >
                    <PresetPreviewThumb preset={preset} />
                    <div className="preset-card-body">
                      <span className="preset-card-name">{preset.name}</span>
                      <span className="preset-card-meta">
                        {renderMeta(preset)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="preset-card-delete"
                    title={t("preset.deleteTitle")}
                    aria-label={`${t("preset.deleteTitle")}: ${preset.name}`}
                    onClick={() => onDeletePreset(preset.id)}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
