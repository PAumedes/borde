<div align="center">

<img src="docs/assets/borde-icon.svg" alt="Borde" width="76" height="76" />

# Borde

**Minimal, editorial photo framing for Adobe Photoshop (UXP).**  
Instagram aspect ratios, diptychs & triptychs, gallery passe-partout, Polaroid 600 & Fujifilm Instax frames, 35mm film borders, and non-destructive film grain.

[![CI](https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml)
[![Docs](https://github.com/PAumedes/ps-ig-studio/actions/workflows/pages.yml/badge.svg)](https://paumedes.github.io/ps-ig-studio/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Photoshop UXP](https://img.shields.io/badge/Photoshop-UXP%20v24.4%2B-31A8FF.svg)](https://developer.adobe.com/photoshop/uxp/)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20ES-22c55e.svg)](README.es.md)

**[English](README.md)** · **[Español](README.es.md)** · **[Live Docs & How-To](https://paumedes.github.io/ps-ig-studio/)** · **[Help Reference](https://paumedes.github.io/ps-ig-studio/help.html)**

</div>

---

## Preview

<p align="center">
  <img src="docs/assets/screenshot-layout.png" alt="Borde — Editorial Triptych & Passe-Partout" width="100%" />
</p>

| Polaroid & Instax Instant Frames | Spanish UI (`ES`) |
| :---: | :---: |
| <img src="docs/assets/screenshot-polaroid.png" alt="Polaroid 600 & Instax instant frames" width="100%" /> | <img src="docs/assets/screenshot-es.png" alt="Borde Spanish interface" width="100%" /> |

---

## Why Borde?

Preparing photographs for Instagram shouldn't feel like graphic design busywork. **Borde** stays quiet, intuitive, and photography-first:

- **Instant & Film Frames**: Authentic physical proportions for **Polaroid 600**, **Fujifilm Instax Mini**, **Instax Square**, **Instax Wide**, and **35mm Film** — with archival paper tone, subtle card shadows, and an optional sans-serif caption on the bottom chin.
- **Gallery Passe-Partout**: Uniform outer margin, museum bottom-weighted vertical offset, inner gutters, thin keylines, and custom or photo-sampled backgrounds.
- **Diptychs & Triptychs (Multi-Photo or Single-Photo)**: Single, Side-by-Side, Stacked, Full + Detail, 3 Columns, 3 Rows, Feature Left, Feature Top — works with multiple photographs or detail crops from one photograph.
- **Instagram Aspect Ratios**: `4:5` (`1080×1350`), `3:4` (`1080×1440`), `1:1` (`1080×1080`), `1.91:1` (`1080×566`), `9:16` (`1080×1920`), Custom dimensions, plus `1×` / `2×` export scaling.
- **Non-Destructive Film Grain**: Amount, Size, Roughness, Monochrome toggle, and *Photos Only* vs *Whole Canvas* — rendered in Photoshop as an editable 50% gray Soft Light layer.
- **Safe Export Pipeline**: Exports 8-bit sRGB JPEGs or layered PSD documents (Smart Objects + vector/pixel masks) without ever touching your original files.
- **Bilingual (`EN` / `ES`)**: Instant language switch across the app, in-app Help modal, and GitHub Pages documentation.

---

## Installation

### Option A — One-Click `.ccx` Installer (Recommended)
1. Download `borde.ccx` from [GitHub Releases](https://github.com/PAumedes/ps-ig-studio/releases).
2. Double-click the `.ccx` file to install via Creative Cloud Desktop.
3. Open **Adobe Photoshop (v24.4+)** → **Plugins → Borde**.

### Option B — Build & Load with UXP Developer Tool
```bash
git clone https://github.com/PAumedes/ps-ig-studio.git
cd ps-ig-studio
npm install
npm run build:uxp
```
In Adobe **UXP Developer Tool**, click **Add Plugin** → select `dist-uxp/manifest.json` → **Load**.

---

## Development & Architecture

```bash
npm run dev          # Interactive browser preview with bundled editorial photographs
npm run typecheck    # Strict TypeScript check
npm test             # Vitest TDD suite (frames, layout, color, grain, i18n, UXP descriptors & bridge)
npm run build        # Build web preview (dist-web/) + Photoshop UXP bundle (dist-uxp/)
```

Built following **Martin Fowler's Refactoring principles** and **TDD**:
- Pure domain engines (`src/engine/frames.ts`, `layout.ts`, `color.ts`, `grain.ts`) decoupled from React UI and Photoshop UXP I/O.
- Full English / Spanish translation parity enforced automatically by unit tests (`src/i18n/i18n.test.ts`).

---

## License

[MIT](LICENSE) © Patricio Aumedes
