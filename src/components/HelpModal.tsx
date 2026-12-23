import { useEffect, useRef, useState } from "react";
import type { Locale, TranslationKey } from "../i18n/translations";
import { isUxpEnvironment, openExternalUrl } from "../uxp/photoshopBridge";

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
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [failedLink, setFailedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFailedLink(false);
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const docsUrl = `https://paumedes.github.io/borde/help.html?lang=${locale}`;
  const releaseUrl = "https://github.com/PAumedes/borde/releases/latest";
  const launchInUxp = (event: React.MouseEvent, url: string) => {
    if (!isUxpEnvironment()) return;
    event.preventDefault();
    setFailedLink(false);
    void openExternalUrl(url, t("help.openLinkConsent")).catch(() => setFailedLink(true));
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="help-modal-title" className="modal-title">
            {t("help.title")}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="secondary-btn"
            onClick={onClose}
          >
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
            href={releaseUrl}
            target="_blank"
            rel="noreferrer"
            className="docs-link"
            onClick={(e) => launchInUxp(e, releaseUrl)}
          >
            ↓ {t("help.downloadPlugin")} ↗
          </a>
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="docs-link"
            onClick={(e) => launchInUxp(e, docsUrl)}
          >
            {t("help.docsLink")} ↗
          </a>
        </div>
        {failedLink && <p role="status">{t("help.openLinkFailed")}</p>}
      </div>
    </div>
  );
}
