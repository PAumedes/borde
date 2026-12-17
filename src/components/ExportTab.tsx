import type { ExportConfig } from "../engine/types";
import type { TranslationKey } from "../i18n/translations";

interface ExportTabProps {
  exportConfig: ExportConfig;
  onPatchExport: (patch: Partial<ExportConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function ExportTab({
  exportConfig,
  onPatchExport,
  t,
}: ExportTabProps) {
  return (
    <div className="section">
      <span className="section-title">{t("export.outputMode")}</span>
      <div className="segmented">
        <button
          type="button"
          className={exportConfig.mode === "jpeg" ? "active" : ""}
          onClick={() => onPatchExport({ mode: "jpeg" })}
        >
          {t("export.srgbJpeg")}
        </button>
        <button
          type="button"
          className={exportConfig.mode === "psd" ? "active" : ""}
          onClick={() => onPatchExport({ mode: "psd" })}
        >
          {t("export.layeredPsd")}
        </button>
      </div>

      {exportConfig.mode === "jpeg" && (
        <>
          <div className="slider-row">
            <div className="slider-meta">
              <span>{t("export.jpegQuality")}</span>
              <span className="slider-value">{exportConfig.jpegQuality}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={100}
              step={1}
              value={exportConfig.jpegQuality}
              onChange={(e) =>
                onPatchExport({ jpegQuality: Number(e.target.value) })
              }
            />
          </div>

          <div className="field">
            <label>{t("export.filenamePrefix")}</label>
            <input
              type="text"
              className="text-input"
              value={exportConfig.fileNamePrefix}
              onChange={(e) =>
                onPatchExport({ fileNamePrefix: e.target.value })
              }
            />
          </div>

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
        </>
      )}

      <p className="hint-text">{t("export.hint")}</p>
    </div>
  );
}
