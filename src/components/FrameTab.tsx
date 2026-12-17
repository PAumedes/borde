import { BACKGROUND_SWATCHES } from "../engine/layout";
import type {
  ComputedLayout,
  LayoutConfig,
  PassePartoutConfig,
} from "../engine/types";
import type { TranslationKey } from "../i18n/translations";

interface FrameTabProps {
  config: LayoutConfig;
  layout: ComputedLayout;
  paneCount: number;
  onPatchPassePartout: (patch: Partial<PassePartoutConfig>) => void;
  onChangeBackground: (hex: string) => void;
  onEyedropper: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function FrameTab({
  config,
  layout,
  paneCount,
  onPatchPassePartout,
  onChangeBackground,
  onEyedropper,
  t,
}: FrameTabProps) {
  const { passePartout } = config;

  return (
    <>
      <div className="section">
        <span className="section-title">{t("frame.passePartout")}</span>

        <div className="slider-row">
          <div className="slider-meta">
            <span>{t("frame.outerMargin")}</span>
            <span className="slider-value">
              {passePartout.marginPercent}% ({layout.margins.top}px)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={25}
            step={0.5}
            value={passePartout.marginPercent}
            onChange={(e) =>
              onPatchPassePartout({ marginPercent: Number(e.target.value) })
            }
          />
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>{t("frame.galleryOffset")}</span>
            <span className="slider-value">
              +{passePartout.galleryOffsetPercent}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={passePartout.galleryOffsetPercent}
            onChange={(e) =>
              onPatchPassePartout({
                galleryOffsetPercent: Number(e.target.value),
              })
            }
          />
        </div>

        {paneCount > 1 && (
          <div className="slider-row">
            <div className="slider-meta">
              <span>{t("frame.innerGutter")}</span>
              <span className="slider-value">{passePartout.gutterPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={1}
              value={passePartout.gutterPx}
              onChange={(e) =>
                onPatchPassePartout({ gutterPx: Number(e.target.value) })
              }
            />
          </div>
        )}
      </div>

      <div className="section">
        <span className="section-title">{t("frame.backgroundColor")}</span>
        <div className="swatch-row">
          {BACKGROUND_SWATCHES.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              className={`swatch ${config.backgroundColor.toUpperCase() === swatch.hex ? "active" : ""}`}
              style={{ backgroundColor: swatch.hex }}
              title={swatch.label}
              onClick={() => onChangeBackground(swatch.hex)}
            />
          ))}
          <input
            type="color"
            className="color-input"
            value={config.backgroundColor}
            onChange={(e) => onChangeBackground(e.target.value.toUpperCase())}
            title={t("frame.backgroundColor")}
          />
          <button
            type="button"
            className="secondary-btn"
            onClick={onEyedropper}
          >
            {t("frame.matchPhoto")}
          </button>
        </div>

        <div className="field">
          <label>{t("frame.hex")}</label>
          <input
            type="text"
            className="text-input"
            value={config.backgroundColor}
            onChange={(e) => onChangeBackground(e.target.value)}
          />
        </div>
      </div>

      <div className="section">
        <span className="section-title">{t("frame.keyline")}</span>
        <div className="slider-row">
          <div className="slider-meta">
            <span>{t("frame.strokeWidth")}</span>
            <span className="slider-value">{passePartout.keylinePx}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={passePartout.keylinePx}
            onChange={(e) =>
              onPatchPassePartout({ keylinePx: Number(e.target.value) })
            }
          />
        </div>

        {passePartout.keylinePx > 0 && (
          <div className="swatch-row">
            <input
              type="color"
              className="color-input"
              value={passePartout.keylineColor}
              onChange={(e) =>
                onPatchPassePartout({ keylineColor: e.target.value })
              }
            />
            <span className="slider-value">
              {passePartout.keylineColor.toUpperCase()}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
