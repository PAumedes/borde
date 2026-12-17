import type { Locale, TranslationKey } from "../i18n/translations";

interface HelpModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const HELP_SECTIONS: Array<[TranslationKey, TranslationKey]> = [
  ["help.shortcutsTitle", "help.shortcutsBody"],
  ["help.modesTitle", "help.modesBody"],
  ["help.frameTitle", "help.frameBody"],
  ["help.grainTitle", "help.grainBody"],
  ["help.exportTitle", "help.exportBody"],
];

export function HelpModal({ open, locale, onClose, t }: HelpModalProps) {
  if (!open) return null;

  const docsUrl = `https://paumedes.github.io/ps-ig-studio/help.html?lang=${locale}`;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t("help.title")}
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{t("help.title")}</h2>
          <button type="button" className="secondary-btn" onClick={onClose}>
            {t("help.close")}
          </button>
        </div>

        <div className="modal-body">
          {HELP_SECTIONS.map(([titleKey, bodyKey]) => (
            <div key={titleKey} className="help-item">
              <h3>{t(titleKey)}</h3>
              <p>{t(bodyKey)}</p>
            </div>
          ))}
        </div>

        <div className="modal-footer">
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="docs-link"
          >
            {t("help.docsLink")} ↗
          </a>
        </div>
      </div>
    </div>
  );
}
