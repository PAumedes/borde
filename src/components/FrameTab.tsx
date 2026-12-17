import { useEffect, useState } from "react";
import { isValidHexColor, normalizeHexColor } from "../engine/color";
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
  inUxp: boolean;
  onPatchPassePartout: (patch: Partial<PassePartoutConfig>) => void;
  onChangeBackground: (hex: string) => void;
  onEyedropper: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function FrameTab({
  config,
  layout,
  paneCount,
  inUxp,
  onPatchPassePartout,
  onChangeBackground,
  onEyedropper,
  t,
}: FrameTabProps) {
  const { passePartout } = config;
  const [bgDraft, setBgDraft] = useState(config.backgroundColor);
  const [bgInvalid, setBgInvalid] = useState(false);
  const [keylineDraft, setKeylineDraft] = useState(passePartout.keylineColor);
  const [keylineInvalid, setKeylineInvalid] = useState(false);

  useEffect(() => {
    setBgDraft(config.backgroundColor);
    setBgInvalid(false);
  }, [config.backgroundColor]);

  useEffect(() => {
    setKeylineDraft(passePartout.keylineColor);
    setKeylineInvalid(false);
  }, [passePartout.keylineColor]);

  const handleBgDraftChange = (raw: string) => {
    setBgDraft(raw);
    if (isValidHexColor(raw)) {
      setBgInvalid(false);
      onChangeBackground(normalizeHexColor(raw, config.backgroundColor));
    } else {
      setBgInvalid(true);
    }
  };

  const handleKeylineDraftChange = (raw: string) => {
    setKeylineDraft(raw);
    if (isValidHexColor(raw)) {
      setKeylineInvalid(false);
      onPatchPassePartout({
        keylineColor: normalizeHexColor(raw, passePartout.keylineColor),
      });
    } else {
      setKeylineInvalid(true);
    }
  };

  return (
    <>
      <div className="section">
        <span className="section-title">{t("frame.passePartout")}</span>

        <label className="slider-row">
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
        </label>

        <label className="slider-row">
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
        </label>

        {paneCount > 1 && (
          <label className="slider-row">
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
          </label>
        )}
      </div>

      <div className="section">
        <span className="section-title">{t("frame.backgroundColor")}</span>
        <div className="swatch-row">
          {BACKGROUND_SWATCHES.map((swatch) => {
            const active = config.backgroundColor.toUpperCase() === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                className={`swatch ${active ? "active" : ""}`}
                style={{ backgroundColor: swatch.hex }}
                title={swatch.label}
                aria-label={swatch.label}
                aria-pressed={active}
                onClick={() => onChangeBackground(swatch.hex)}
              />
            );
          })}
          {!inUxp && (
            <input
              type="color"
              className="color-input"
              value={config.backgroundColor}
              onChange={(e) => onChangeBackground(e.target.value.toUpperCase())}
              title={t("frame.backgroundColor")}
              aria-label={t("frame.backgroundColor")}
            />
          )}
          {!inUxp && (
            <button
              type="button"
              className="secondary-btn"
              onClick={onEyedropper}
            >
              {t("frame.matchPhoto")}
            </button>
          )}
        </div>

        <label className="field">
          <span>{t("frame.hex")}</span>
          <input
            type="text"
            className="text-input"
            value={bgDraft}
            aria-invalid={bgInvalid}
            onChange={(e) => handleBgDraftChange(e.target.value)}
            onBlur={() => {
              if (bgInvalid) {
                setBgDraft(config.backgroundColor);
                setBgInvalid(false);
              }
            }}
          />
        </label>
        {bgInvalid && <p className="hint-text">{t("frame.invalidHex")}</p>}
      </div>

      <div className="section">
        <span className="section-title">{t("frame.keyline")}</span>
        <label className="slider-row">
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
        </label>

        {passePartout.keylinePx > 0 && (
          <>
            <div className="swatch-row">
              {!inUxp && (
                <input
                  type="color"
                  className="color-input"
                  value={passePartout.keylineColor}
                  aria-label={t("frame.keyline")}
                  onChange={(e) =>
                    onPatchPassePartout({
                      keylineColor: e.target.value.toUpperCase(),
                    })
                  }
                />
              )}
              <input
                type="text"
                className="text-input"
                value={keylineDraft}
                aria-label={t("frame.hex")}
                aria-invalid={keylineInvalid}
                onChange={(e) => handleKeylineDraftChange(e.target.value)}
                onBlur={() => {
                  if (keylineInvalid) {
                    setKeylineDraft(passePartout.keylineColor);
                    setKeylineInvalid(false);
                  }
                }}
              />
            </div>
            {keylineInvalid && (
              <p className="hint-text">{t("frame.invalidHex")}</p>
            )}
          </>
        )}
      </div>
    </>
  );
}
