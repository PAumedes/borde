# AGENTS.md

Guidance for coding agents working on **ps-ig-studio** (IG Frame Studio — Adobe Photoshop UXP plugin + live browser preview).

## Project Overview

IG Frame Studio is a Photoshop UXP plugin (`manifestVersion: 5`, Photoshop `apiVersion: 2`, min Photoshop `24.4.0`) for generating Instagram post and story JPEGs (or layered PSDs) with:
- Aspect ratio presets (`4:5`, `3:4`, `1:1`, `1.91:1`, `9:16`, `custom`) and `1×` / `2×` scaling
- Single, Dupla/Diptych, and Triptych templates with adjustable split ratios
- Both **Multi-Photo** and **Single-Photo (independent pane crops)** modes
- Passe-partout outer margins, gallery bottom offset, inner gutter, keyline stroke, and background color / photo color sampling
- Non-destructive Film Grain (`amount`, `size`, `roughness`, `monochrome`, `photos` vs `canvas` target)

## Dual-Runtime Architecture

The same TypeScript + React codebase runs in two environments:

1. **Browser Preview** (`npm run dev` / `npm run build:web` → `dist-web/`):
   - Uses local procedural sample photos (`src/preview/samplePhotos.ts`) + user file uploads.
   - Renders live layout and film grain on HTML5 `<canvas>` (`src/engine/canvasRenderer.ts`) and supports full-resolution JPEG download.
2. **Adobe Photoshop UXP** (`npm run build:uxp` → `dist-uxp/`):
   - Bundles as a classic IIFE (`index.js` + `style.css` + `index.html` + `manifest.json` + `icons/`) via `vite.uxp.config.ts`.
   - Detects Photoshop UXP at runtime via `isUxpEnvironment()` in `src/uxp/photoshopBridge.ts`.
   - Executes all Photoshop mutations inside `core.executeAsModal(...)` using `action.batchPlay`.

## Repository Layout

- `manifest.json` — Photoshop UXP manifest v5 (copied into `dist-uxp/` on build)
- `icons/` — Dark and light `@1x` (23×23) and `@2x` (46×46) PNG icons
- `src/engine/types.ts` — Shared configuration and geometry types
- `src/engine/layout.ts` — Pure deterministic layout and image-placement math (no DOM or UXP dependencies)
- `src/engine/layout.test.ts` — Vitest unit tests for geometry, margins, templates, and pan/zoom clamping
- `src/engine/canvasRenderer.ts` — HTML5 canvas renderer, seeded film grain synthesis, color sampler, and browser JPEG export
- `src/uxp/photoshopBridge.ts` — Photoshop UXP runtime bridge (open documents, UXP file picker, non-destructive `batchPlay` builder, sRGB JPEG & layered PSD export)
- `src/preview/samplePhotos.ts` — Offline sample photo generator for browser preview
- `src/components/TemplateIcon.tsx` — SVG icons for templates
- `src/App.tsx`, `src/styles.css` — Panel UI (responsive for both desktop preview and narrow 360px docked Photoshop panel)
- `.github/workflows/ci.yml` — Typecheck, unit tests, web + UXP build, and `.ccx` artifact upload
- `.github/workflows/release.yml` — Builds and attaches `ig-frame-studio-<tag>.ccx` on `v*` tag pushes

## Commands

```bash
npm install
npm run dev          # Interactive browser preview (http://127.0.0.1:5173)
npm run typecheck    # TypeScript check (tsc --noEmit)
npm test             # Run Vitest unit tests
npm run build        # Build both dist-web/ and dist-uxp/
npm run build:uxp    # Build Photoshop UXP bundle only (dist-uxp/)
```

Always run `npm run typecheck && npm test && npm run build` before committing changes.

## Photoshop UXP Constraints & Gotchas

- **Bundle format**: Keep `vite.uxp.config.ts` outputting an `iife` bundle loaded via `<script src="./index.js">` (not `type="module"`), and keep `"photoshop"` and `"uxp"` externalized. Access them through runtime `globalThis.require` so browser builds never fail.
- **Modal execution**: Every Photoshop document/layer mutation in `apiVersion: 2` must run inside `photoshop.core.executeAsModal(...)`.
- **`batchPlay` RGBColor quirk**: Photoshop ActionDescriptors use `"grain"` (not `"green"`) for the green channel (`{ _obj: "RGBColor", red, grain, blue }`). Do not rename it.
- **Non-destructive guarantee**: Never modify the user's open source documents. Copy merged pixels or place local files into a freshly created working document, convert to Smart Objects with rectangular layer masks, and close the working doc without saving after JPEG export.
- **CSS compatibility**: UXP supports standard Flexbox, CSS variables, and standard form controls, but does not support all modern browser CSS (avoid `backdrop-filter`, `subgrid`, or complex `color-mix()`).
- **Build outputs**: Never commit `dist-web/`, `dist-uxp/`, or `*.ccx` artifacts.

## Testing & Engineering Conventions

- **TDD**: Write failing Vitest unit tests first before adding or changing logic in `src/engine/`, `src/uxp/descriptors.ts`, or `src/i18n/`.
- **Martin Fowler's Refactoring principles**: Keep components and functions small and single-responsibility; extract pure domain helpers (`color.ts`, `grain.ts`, `layout.ts`, `descriptors.ts`) away from React and Photoshop UXP I/O; replace magic numbers with named constants; eliminate duplicated logic.
- **Bilingual (EN / ES) parity**: Every user-facing string in the app (`src/i18n/translations.ts`) and docs (`docs/*.html`) must exist in both English and Spanish. `src/i18n/i18n.test.ts` enforces 100% key parity.
- Default branch is `main`. Keep commits clean and focused.
- Releases are cut by pushing a semver tag (`git tag vX.Y.Z && git push origin vX.Y.Z`), which triggers `.github/workflows/release.yml` to build and publish the `.ccx` installer.
