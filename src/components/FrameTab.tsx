import { useEffect, useState } from "react";
import { isValidHexColor, normalizeHexColor } from "../engine/color";
import { FRAME_STYLES } from "../engine/frames";
import { BACKGROUND_SWATCHES } from "../engine/layout";
import type {
  ComputedLayout,
  FrameConfig,
  FrameStyleId,
  LayoutConfig,
  PassePartoutConfig,
} from "../engine/types";
import type { TranslationKey } from "../i18n/translations";

interface FrameTabProps {
  config: LayoutConfig;
  layout: ComputedLayout;
  paneCount: number;
  inUxp: boolean;
  onPatchFrame: (patch: Partial<FrameConfig>) => void;
  onPatchPassePartout: (patch: Partial<PassePartoutConfig>) => void;
  onChangeBackground: (hex: string) => void;
  onEyedropper: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

function FrameStyleGlyph({ id }: { id: FrameStyleId }) {
  if (id === "gallery") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="3" y="3" width="22" height="22" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="7" y="7" width="14" height="14" fill="currentColor" opacity="0.35" />
      </svg>
    );
  }
  if (id === "polaroid-600") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="4" y="2" width="20" height="24" rx="1.5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.4" />
        <rect x="6.5" y="4.5" width="15" height="14.5" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (id === "instax-mini") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="6.5" y="2" width="15" height="24" rx="2" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.4" />
        <rect x="8.5" y="4.5" width="11" height="14.5" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (id === "instax-square") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="4" y="2.5" width="20" height="23" rx="2" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.4" />
        <rect x="6.5" y="5" width="15" height="14" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (id === "instax-wide") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="2" y="5" width="24" height="18" rx="1.5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.4" />
        <rect x="4" y="7" width="20" height="11" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (id === "diapo-ektachrome") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="3" y="3" width="22" height="22" rx="2.5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.4" />
        <rect x="6" y="8" width="16" height="12" rx="1.5" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (id === "film-70mm") {
    return (
      <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
        <rect x="1.5" y="6" width="25" height="16" rx="1" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.4" />
        <rect x="4" y="9" width="20" height="10" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="frame-glyph" aria-hidden="true">
      <rect x="2" y="4" width="24" height="20" rx="1" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.4" />
      <rect x="4.5" y="8" width="19" height="12" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

export function FrameTab({
  config,
  layout,
  paneCount,
  inUxp,
  onPatchFrame,
  onPatchPassePartout,
  onChangeBackground,
  onEyedropper,
  t,
}: FrameTabProps) {
  const { passePartout, frame } = config;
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

  const isInstantFrame = frame.style !== "gallery";
  const isFilmStrip =
    frame.style === "film-35mm" || frame.style === "film-70mm";

  return (
    <>
      <div className="section">
        <span className="section-title">{t("frame.style")}</span>
        <div className="template-grid">
          {FRAME_STYLES.map((style) => {
            const active = frame.style === style.id;
            const labelKey = `frame.style.${style.id}` as TranslationKey;
            return (
              <button
                key={style.id}
                type="button"
                className={`template-card ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => onPatchFrame({ style: style.id })}
              >
                <FrameStyleGlyph id={style.id} />
                <span>{t(labelKey)}</span>
              </button>
            );
          })}
        </div>

        {isInstantFrame && (
          <>
            <label className="slider-row">
              <div className="slider-meta">
                <span>{t("frame.patina")}</span>
                <span className="slider-value">{frame.patina}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={frame.patina}
                onChange={(e) =>
                  onPatchFrame({ patina: Number(e.target.value) })
                }
              />
            </label>

            {!isFilmStrip && (
              <label className="field">
                <span>{t("frame.caption")}</span>
                <input
                  type="text"
                  className="text-input"
                  maxLength={48}
                  placeholder={t("frame.captionPlaceholder")}
                  value={frame.caption}
                  onChange={(e) => onPatchFrame({ caption: e.target.value })}
                />
              </label>
            )}

            {!isFilmStrip && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={frame.rotated}
                  onChange={(e) =>
                    onPatchFrame({ rotated: e.target.checked })
                  }
                />
                {t("frame.rotate")}
              </label>
            )}

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={frame.showShadow}
                onChange={(e) =>
                  onPatchFrame({ showShadow: e.target.checked })
                }
              />
              {t("frame.cardShadow")}
            </label>
          </>
        )}
      </div>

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
