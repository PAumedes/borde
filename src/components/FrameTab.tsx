import {
  FRAME_STYLES,
  getFrameStyleDef,
  resolvePaneCaption,
} from "../engine/frames";
import { HexColorField } from "./HexColorField";
import { ResettableSlider } from "./ResettableSlider";
import { BACKGROUND_SWATCHES, createDefaultConfig } from "../engine/layout";

const DEFAULT_PASSE_PARTOUT = createDefaultConfig().passePartout;
import type {
  ComputedLayout,
  FrameConfig,
  FrameStyleId,
  LayoutConfig,
  PaneState,
  PassePartoutConfig,
} from "../engine/types";
import type { TranslationKey } from "../i18n/translations";

interface FrameTabProps {
  config: LayoutConfig;
  layout: ComputedLayout;
  paneCount: number;
  selectedPane: number;
  inUxp: boolean;
  onPatchFrame: (patch: Partial<FrameConfig>) => void;
  onUpdatePane: (index: number, patch: Partial<PaneState>) => void;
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
  selectedPane,
  inUxp,
  onPatchFrame,
  onUpdatePane,
  onPatchPassePartout,
  onChangeBackground,
  onEyedropper,
  t,
}: FrameTabProps) {
  const { passePartout, frame } = config;
  const styleDef = getFrameStyleDef(frame.style);
  const isPaperCard = styleDef.family === "paper-card";
  const isNonGallery = styleDef.family !== "gallery";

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

        {isPaperCard && (
          <>
            <label className="field">
              <span>
                {paneCount > 1
                  ? t("frame.captionPane", { n: selectedPane + 1 })
                  : t("frame.caption")}
              </span>
              <input
                type="text"
                className="text-input"
                maxLength={48}
                placeholder={t("frame.captionPlaceholder")}
                value={
                  paneCount > 1
                    ? resolvePaneCaption(config.panes[selectedPane], frame.caption)
                    : frame.caption
                }
                onChange={(e) => {
                  if (paneCount > 1) {
                    onUpdatePane(selectedPane, { caption: e.target.value });
                  } else {
                    onPatchFrame({ caption: e.target.value });
                  }
                }}
              />
            </label>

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

        {inUxp && isNonGallery && (
          <p className="hint-text">{t("frame.psSimplifiedNote")}</p>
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
          <ResettableSlider
            min={0}
            max={25}
            step={0.5}
            value={passePartout.marginPercent}
            defaultValue={DEFAULT_PASSE_PARTOUT.marginPercent}
            resetHint={t("slider.doubleClickReset")}
            onChange={(marginPercent) => onPatchPassePartout({ marginPercent })}
          />
        </label>

        <label className="slider-row">
          <div className="slider-meta">
            <span>{t("frame.galleryOffset")}</span>
            <span className="slider-value">
              +{passePartout.galleryOffsetPercent}%
            </span>
          </div>
          <ResettableSlider
            min={0}
            max={12}
            step={0.5}
            value={passePartout.galleryOffsetPercent}
            defaultValue={DEFAULT_PASSE_PARTOUT.galleryOffsetPercent}
            resetHint={t("slider.doubleClickReset")}
            onChange={(galleryOffsetPercent) =>
              onPatchPassePartout({ galleryOffsetPercent })
            }
          />
        </label>

        {paneCount > 1 && (
          <label className="slider-row">
            <div className="slider-meta">
              <span>{t("frame.innerGutter")}</span>
              <span className="slider-value">{passePartout.gutterPx}px</span>
            </div>
            <ResettableSlider
              min={0}
              max={80}
              step={1}
              value={passePartout.gutterPx}
              defaultValue={DEFAULT_PASSE_PARTOUT.gutterPx}
              resetHint={t("slider.doubleClickReset")}
              onChange={(gutterPx) => onPatchPassePartout({ gutterPx })}
            />
          </label>
        )}
      </div>

      <div className="section">
        <span className="section-title">{t("frame.backgroundColor")}</span>
        <div className="swatch-row">
          {BACKGROUND_SWATCHES.map((swatch) => {
            const active = config.backgroundColor.toUpperCase() === swatch.hex;
            const label = t(`frame.swatch.${swatch.hex}` as TranslationKey);
            return (
              <button
                key={swatch.hex}
                type="button"
                className={`swatch ${active ? "active" : ""}`}
                style={{ backgroundColor: swatch.hex }}
                title={label}
                aria-label={label}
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

        <HexColorField
          value={config.backgroundColor}
          label={t("frame.hex")}
          invalidMessage={t("frame.invalidHex")}
          onChange={onChangeBackground}
        />
      </div>

      <div className="section">
        <span className="section-title">{t("frame.keyline")}</span>
        <label className="slider-row">
          <div className="slider-meta">
            <span>{t("frame.strokeWidth")}</span>
            <span className="slider-value">{passePartout.keylinePx}px</span>
          </div>
          <ResettableSlider
            min={0}
            max={8}
            step={1}
            value={passePartout.keylinePx}
            defaultValue={DEFAULT_PASSE_PARTOUT.keylinePx}
            resetHint={t("slider.doubleClickReset")}
            onChange={(keylinePx) => onPatchPassePartout({ keylinePx })}
          />
        </label>

        {passePartout.keylinePx > 0 && (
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
            <HexColorField
              value={passePartout.keylineColor}
              ariaLabel={t("frame.hex")}
              invalidMessage={t("frame.invalidHex")}
              onChange={(hex) => onPatchPassePartout({ keylineColor: hex })}
            />
          </div>
        )}
      </div>
    </>
  );
}
