import { createDefaultConfig } from "../engine/layout";
import type { GrainConfig } from "../engine/types";
import type { TranslationKey } from "../i18n/translations";
import { ResettableSlider } from "./ResettableSlider";

const DEFAULT_GRAIN = createDefaultConfig().grain;

interface GrainTabProps {
  grain: GrainConfig;
  onPatchGrain: (patch: Partial<GrainConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function GrainTab({ grain, onPatchGrain, t }: GrainTabProps) {
  return (
    <div className="section">
      <div className="section-header">
        <span className="section-title">{t("grain.title")}</span>
        {grain.amount > 0 && (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => onPatchGrain({ amount: 0 })}
          >
            {t("grain.clear")}
          </button>
        )}
      </div>

      <div className="slider-row">
        <div className="slider-meta">
          <span>{t("grain.amount")}</span>
          <span className="slider-value">{grain.amount}</span>
        </div>
        <ResettableSlider
          min={0}
          max={100}
          step={1}
          value={grain.amount}
          defaultValue={DEFAULT_GRAIN.amount}
          resetHint={t("slider.doubleClickReset")}
          onChange={(amount) => onPatchGrain({ amount })}
        />
      </div>

      <div className="slider-row">
        <div className="slider-meta">
          <span>{t("grain.size")}</span>
          <span className="slider-value">{grain.size.toFixed(1)}</span>
        </div>
        <ResettableSlider
          min={0.5}
          max={3}
          step={0.1}
          value={grain.size}
          defaultValue={DEFAULT_GRAIN.size}
          resetHint={t("slider.doubleClickReset")}
          onChange={(size) => onPatchGrain({ size })}
        />
      </div>

      <div className="slider-row">
        <div className="slider-meta">
          <span>{t("grain.roughness")}</span>
          <span className="slider-value">{grain.roughness}</span>
        </div>
        <ResettableSlider
          min={0}
          max={100}
          step={1}
          value={grain.roughness}
          defaultValue={DEFAULT_GRAIN.roughness}
          resetHint={t("slider.doubleClickReset")}
          onChange={(roughness) => onPatchGrain({ roughness })}
        />
      </div>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={grain.monochrome}
          onChange={(e) => onPatchGrain({ monochrome: e.target.checked })}
        />
        {t("grain.monochrome")}
      </label>

      <div className="section">
        <span className="section-title">{t("grain.applyTo")}</span>
        <div className="segmented">
          <button
            type="button"
            className={grain.target === "photos" ? "active" : ""}
            onClick={() => onPatchGrain({ target: "photos" })}
          >
            {t("grain.photosOnly")}
          </button>
          <button
            type="button"
            className={grain.target === "canvas" ? "active" : ""}
            onClick={() => onPatchGrain({ target: "canvas" })}
          >
            {t("grain.wholeCanvas")}
          </button>
        </div>
      </div>

      <p className="hint-text">{t("grain.hint")}</p>
    </div>
  );
}
