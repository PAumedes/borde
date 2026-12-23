import type { TemplateId } from "../engine/types";

export function TemplateIcon({ id }: { id: TemplateId }) {
  return (
    <svg width="28" height="32" viewBox="0 0 28 32" fill="none" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="26"
        height="30"
        rx="2"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      {id === "single" && (
        <rect x="4" y="4" width="20" height="24" rx="1" fill="currentColor" fillOpacity="0.75" />
      )}
      {id === "diptych-col" && (
        <>
          <rect x="4" y="4" width="9" height="24" rx="1" fill="currentColor" fillOpacity="0.75" />
          <rect x="15" y="4" width="9" height="24" rx="1" fill="currentColor" fillOpacity="0.55" />
        </>
      )}
      {id === "diptych-row" && (
        <>
          <rect x="4" y="4" width="20" height="11" rx="1" fill="currentColor" fillOpacity="0.75" />
          <rect x="4" y="17" width="20" height="11" rx="1" fill="currentColor" fillOpacity="0.55" />
        </>
      )}
      {id === "diptych-detail" && (
        <>
          <rect x="4" y="4" width="20" height="15" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="4" y="21" width="20" height="7" rx="1" fill="currentColor" fillOpacity="0.5" />
        </>
      )}
      {id === "triptych-col" && (
        <>
          <rect x="4" y="4" width="5.5" height="24" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="11.25" y="4" width="5.5" height="24" rx="1" fill="currentColor" fillOpacity="0.65" />
          <rect x="18.5" y="4" width="5.5" height="24" rx="1" fill="currentColor" fillOpacity="0.5" />
        </>
      )}
      {id === "triptych-row" && (
        <>
          <rect x="4" y="4" width="20" height="6.8" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="4" y="12.6" width="20" height="6.8" rx="1" fill="currentColor" fillOpacity="0.65" />
          <rect x="4" y="21.2" width="20" height="6.8" rx="1" fill="currentColor" fillOpacity="0.5" />
        </>
      )}
      {id === "triptych-feature-left" && (
        <>
          <rect x="4" y="4" width="11" height="24" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="17" y="4" width="7" height="11" rx="1" fill="currentColor" fillOpacity="0.6" />
          <rect x="17" y="17" width="7" height="11" rx="1" fill="currentColor" fillOpacity="0.45" />
        </>
      )}
      {id === "triptych-feature-top" && (
        <>
          <rect x="4" y="4" width="20" height="13" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="4" y="19" width="9" height="9" rx="1" fill="currentColor" fillOpacity="0.6" />
          <rect x="15" y="19" width="9" height="9" rx="1" fill="currentColor" fillOpacity="0.45" />
        </>
      )}
      {id === "quad-grid" && (
        <>
          <rect x="4" y="4" width="9" height="11" rx="1" fill="currentColor" fillOpacity="0.8" />
          <rect x="15" y="4" width="9" height="11" rx="1" fill="currentColor" fillOpacity="0.65" />
          <rect x="4" y="17" width="9" height="11" rx="1" fill="currentColor" fillOpacity="0.55" />
          <rect x="15" y="17" width="9" height="11" rx="1" fill="currentColor" fillOpacity="0.45" />
        </>
      )}
    </svg>
  );
}
