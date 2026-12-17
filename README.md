# IG Frame Studio

Photoshop UXP plugin for creating Instagram post and story JPEGs with aspect ratio presets, diptych/triptych templates, passe-partout framing, custom backgrounds, and non-destructive film grain.

## Features

- **Instagram Aspect Ratios**: `4:5` (`1080×1350`), `3:4` (`1080×1440`), `1:1` (`1080×1080`), `1.91:1` (`1080×566`), `9:16` Story (`1080×1920`), custom dimensions, and `1×` / `2×` resolution scaling.
- **Templates**: Single, 3 Duplas/Diptychs (Side by Side, Stacked, Full + Detail), and 4 Triptychs (3 Columns, 3 Rows, Feature Left, Feature Top) with adjustable split proportion.
- **Multi-Photo & Single-Photo Modes**: Combine different photos across panes or crop/zoom a single source photo across multiple panes.
- **Passe-Partout & Colors**: Outer margin, gallery bottom offset, inner gutter, optional keyline stroke, quick swatches, custom color picker, and Match Photo sampler.
- **Film Grain**: Amount, Size, Roughness, Monochrome toggle, and Photos-only or Whole-canvas targeting (built as a non-destructive 50% gray Soft Light layer in Photoshop).
- **Non-Destructive Output**: Exports 8-bit sRGB JPEGs with embedded ICC profile or creates a layered PSD with Smart Objects and pane masks without altering your original documents.

## Development & Browser Preview

```bash
npm install
npm run dev
```

Open the local Vite URL to test the full panel UI, upload local photos, adjust layouts/grain, and download full-resolution JPEGs directly in the browser.

## Loading in Adobe Photoshop (UXP)

Requires **Adobe Photoshop 24.4+** and **UXP Developer Tool (UDT)** (available via Creative Cloud Desktop).

```bash
npm run build:uxp
```

1. Open **UXP Developer Tool** and launch Photoshop.
2. Click **Add Plugin** and select `dist-uxp/manifest.json`.
3. Click **Load** — open the panel in Photoshop via **Plugins → IG Frame Studio**.

## Installing from a Release (`.ccx`)

Pushing a version tag (e.g. `git tag v0.1.0 && git push origin v0.1.0`) triggers the GitHub Actions Release workflow, which builds and attaches `ig-frame-studio-<version>.ccx`. Double-click the `.ccx` file to install it directly via Creative Cloud Desktop.

## Scripts

- `npm run dev` — Start interactive browser preview
- `npm run typecheck` — Run TypeScript type checking
- `npm test` — Run layout engine unit tests
- `npm run build` — Build both browser preview (`dist-web/`) and Photoshop UXP bundle (`dist-uxp/`)
