<div align="center">
  <img src="icons/icon-dark@2x.png" alt="IG Frame Studio icon" width="56" height="56" />
  <h1>IG Frame Studio</h1>
  <p><strong>Native Adobe Photoshop UXP plugin for Instagram posts &amp; stories — aspect ratios, diptych/triptych templates, gallery passe-partout, custom backgrounds, and non-destructive film grain.</strong></p>

  <p>
    <a href="https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml">
      <img src="https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="https://github.com/PAumedes/ps-ig-studio/actions/workflows/pages.yml">
      <img src="https://github.com/PAumedes/ps-ig-studio/actions/workflows/pages.yml/badge.svg" alt="Docs Pages" />
    </a>
    <img src="https://img.shields.io/badge/Photoshop-UXP%2024.4%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Photoshop UXP 24.4+" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/i18n-EN%20%7C%20ES-2680EB" alt="English and Spanish" />
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License" />
    </a>
  </p>

  <p>
    <strong>English</strong> · <a href="./README.es.md">Español</a>
    &nbsp;|&nbsp;
    <a href="https://paumedes.github.io/ps-ig-studio/?lang=en">Docs Site</a> ·
    <a href="https://paumedes.github.io/ps-ig-studio/how-to.html?lang=en">How-To Guides</a> ·
    <a href="https://paumedes.github.io/ps-ig-studio/help.html?lang=en">Help &amp; Reference</a>
  </p>
</div>

---

<p align="center">
  <img src="docs/assets/screenshot-layout.png" alt="IG Frame Studio — Triptych Layout & Live Preview" width="900" />
</p>

## Highlights

| Capability | Details |
| --- | --- |
| **Instagram Aspect Ratios** | One-click `4:5` (`1080×1350`), `3:4` (`1080×1440`), `1:1` (`1080×1080`), `1.91:1` (`1080×566`), `9:16` Story (`1080×1920`), `Custom` px, and `1×` / `2×` scaling. |
| **Multi-Photo & Single-Photo Modes** | Combine multiple photographs across panes, or crop & zoom a single photograph across Full + Detail and triptych layouts. |
| **8 Curated Templates** | Single, 3 Duplas (Side by Side, Stacked, Full + Detail), and 4 Triptychs (3 Columns, 3 Rows, Feature Left, Feature Top) with adjustable split proportion. |
| **Gallery Passe-Partout** | Outer margin, museum-style bottom offset, inner gutter, optional inset keyline border, curated swatches, custom hex picker, and **Match Photo** color sampler. |
| **Non-Destructive Film Grain** | Amount, Size, Roughness, Monochrome toggle, and **Photos Only** vs. **Whole Canvas** targeting (50% neutral gray Soft Light layer in Photoshop). |
| **Safe Non-Destructive Export** | Exports 8-bit sRGB JPEGs with embedded ICC profile or creates a layered PSD (Smart Objects + pane masks) without touching your original documents. |
| **Bilingual UI & Docs (EN / ES)** | Instant English / Spanish switching in the plugin panel, in-app Help modal, and GitHub Pages documentation. |

### Film Grain & Bilingual Interface

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshot-grain.png" alt="Film Grain Controls" />
      <p align="center"><sub>Analog Film Grain clipped to photos with Gallery Warm passe-partout</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshot-es.png" alt="Spanish Interface" />
      <p align="center"><sub>Full Spanish (ES) UI with Passe-Partout &amp; Color controls</sub></p>
    </td>
  </tr>
</table>

---

## Installation in Adobe Photoshop

Requires **Adobe Photoshop 24.4+** (macOS or Windows).

### Option A — Release Installer (`.ccx`)
1. Download the latest `ig-frame-studio-vX.Y.Z.ccx` from [Releases](https://github.com/PAumedes/ps-ig-studio/releases).
2. Double-click the `.ccx` file to install via Creative Cloud Desktop.
3. Open **Plugins → IG Frame Studio** in Photoshop.

### Option B — Developer Mode (UXP Developer Tool)
```bash
git clone https://github.com/PAumedes/ps-ig-studio.git
cd ps-ig-studio
npm install
npm run build:uxp
```
1. Open **Adobe UXP Developer Tool (UDT)** and launch Photoshop.
2. Click **Add Plugin** → select `dist-uxp/manifest.json` → click **Load**.

---

## Browser Preview & Development

You can run and test the entire layout engine, templates, passe-partout, film grain, and full-res JPEG export directly in your browser without Photoshop:

```bash
npm install
npm run dev          # Live browser preview at http://127.0.0.1:5173
npm run typecheck    # TypeScript strict check
npm test             # Vitest unit tests (TDD)
npm run build        # Build both dist-web/ and dist-uxp/
```

---

## Documentation

- **[Overview & Showcase](https://paumedes.github.io/ps-ig-studio/?lang=en)**
- **[How-To Guides](https://paumedes.github.io/ps-ig-studio/how-to.html?lang=en)** — Installing in Photoshop, Multi-Photo Duplas/Triptychs, Single-Photo Full + Detail, Gallery Passe-Partout, Film Grain & sRGB Export
- **[Full Help & Reference](https://paumedes.github.io/ps-ig-studio/help.html?lang=en)** — Aspect ratio table, canvas shortcuts, Photoshop PSD layer stack, troubleshooting

## Architecture & Engineering

- Pure, framework-free domain modules (`src/engine/layout.ts`, `src/engine/grain.ts`, `src/engine/color.ts`, `src/uxp/descriptors.ts`) covered by Vitest unit tests.
- Modular React components (`src/components/`) following Martin Fowler's *Refactoring* principles.
- Automated GitHub Actions for CI checks, `.ccx` release packaging on `v*` tags, and GitHub Pages deployment.

## License

[MIT](./LICENSE) © Patricio Aumedes
