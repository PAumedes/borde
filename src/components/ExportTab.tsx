import { createDefaultConfig } from "../engine/layout";
import type { ExportConfig } from "../engine/types";
import type { TranslationKey } from "../i18n/translations";
import { ResettableSlider } from "./ResettableSlider";

const DEFAULT_EXPORT = createDefaultConfig().exportConfig;

interface ExportTabProps {
  exportConfig: ExportConfig;
  inUxp: boolean;
  onPatchExport: (patch: Partial<ExportConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function ExportTab({
  exportConfig,
  inUxp,
  onPatchExport,
  t,
}: ExportTabProps) {
  const showJpegControls = !inUxp || exportConfig.mode === "jpeg";

  return (
    <div className="section">
      {inUxp && (
        <>
          <span className="section-title">{t("export.outputMode")}</span>
          <div className="segmented">
            <button
              type="button"
              className={exportConfig.mode === "jpeg" ? "active" : ""}
              aria-pressed={exportConfig.mode === "jpeg"}
              onClick={() => onPatchExport({ mode: "jpeg" })}
            >
              {t("export.srgbJpeg")}
            </button>
            <button
              type="button"
              className={exportConfig.mode === "psd" ? "active" : ""}
              aria-pressed={exportConfig.mode === "psd"}
              onClick={() => onPatchExport({ mode: "psd" })}
            >
              {t("export.layeredPsd")}
            </button>
          </div>
        </>
      )}

      {showJpegControls && (
        <>
          <label className="slider-row">
            <div className="slider-meta">
              <span>{t("export.jpegQuality")}</span>
              <span className="slider-value">{exportConfig.jpegQuality}%</span>
            </div>
            <ResettableSlider
              min={60}
              max={100}
              step={1}
              value={exportConfig.jpegQuality}
              defaultValue={DEFAULT_EXPORT.jpegQuality}
              resetHint={t("slider.doubleClickReset")}
              onChange={(jpegQuality) => onPatchExport({ jpegQuality })}
            />
          </label>

          <label className="field">
            <span>{t("export.filenamePrefix")}</span>
            <input
              type="text"
              className="text-input"
              value={exportConfig.fileNamePrefix}
              onChange={(e) =>
                onPatchExport({ fileNamePrefix: e.target.value })
              }
            />
          </label>

          {inUxp && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={exportConfig.convertToSrgb}
                onChange={(e) =>
                  onPatchExport({ convertToSrgb: e.target.checked })
                }
              />
              {t("export.convertSrgb")}
            </label>
          )}
        </>
      )}

      <p className="hint-text">
        {inUxp ? t("export.hint") : t("export.browserHint")}
      </p>
    </div>
  );
}
