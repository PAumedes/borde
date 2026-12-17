<div align="center">
  <img src="icons/icon-dark@2x.png" alt="Ícono de IG Frame Studio" width="56" height="56" />
  <h1>IG Frame Studio</h1>
  <p><strong>Plugin UXP nativo para Adobe Photoshop pensado para publicaciones e historias de Instagram: relaciones de aspecto, plantillas de duplas y trípticos, passe-partout de galería, fondos personalizados y grano de película no destructivo.</strong></p>

  <p>
    <a href="https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml">
      <img src="https://github.com/PAumedes/ps-ig-studio/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="https://github.com/PAumedes/ps-ig-studio/actions/workflows/pages.yml">
      <img src="https://github.com/PAumedes/ps-ig-studio/actions/workflows/pages.yml/badge.svg" alt="Docs Pages" />
    </a>
    <img src="https://img.shields.io/badge/Photoshop-UXP%2024.4%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Photoshop UXP 24.4+" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/i18n-EN%20%7C%20ES-2680EB" alt="Inglés y Español" />
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/Licencia-MIT-green.svg" alt="Licencia MIT" />
    </a>
  </p>

  <p>
    <a href="./README.md">English</a> · <strong>Español</strong>
    &nbsp;|&nbsp;
    <a href="https://paumedes.github.io/ps-ig-studio/?lang=es">Documentación</a> ·
    <a href="https://paumedes.github.io/ps-ig-studio/how-to.html?lang=es">Guías Paso a Paso</a> ·
    <a href="https://paumedes.github.io/ps-ig-studio/help.html?lang=es">Ayuda y Referencia</a>
  </p>
</div>

---

<p align="center">
  <img src="docs/assets/screenshot-es.png" alt="IG Frame Studio — Interfaz en Español" width="900" />
</p>

## Características Principales

| Capacidad | Detalles |
| --- | --- |
| **Relaciones de Aspecto para Instagram** | Presets en un clic `4:5` (`1080×1350`), `3:4` (`1080×1440`), `1:1` (`1080×1080`), `1.91:1` (`1080×566`), `9:16` Story (`1080×1920`), `Custom` y escala `1×` / `2×`. |
| **Modo Varias Fotos y Una Foto** | Combina distintas fotografías entre paneles, o encuadra y haz zoom sobre una misma foto en plantillas Entera + Detalle y trípticos. |
| **8 Plantillas** | Simple, 3 Duplas (Lado a Lado, Apilada, Entera + Detalle) y 4 Trípticos (3 Columnas, 3 Filas, Destacada Izq., Destacada Sup.) con proporción ajustable. |
| **Passe-Partout de Galería** | Margen exterior, desfase inferior museográfico, separación interna, filete interior opcional, muestras rápidas, selector Hex y muestreo **Tono de Foto**. |
| **Grano de Película No Destructivo** | Cantidad, Tamaño, Rugosidad, modo monocromático y aplicación en **Solo Fotos** o **Todo el Lienzo** (capa gris al 50% en modo Luz Suave en Photoshop). |
| **Exportación No Destructiva** | Exporta JPEGs sRGB de 8 bits con perfil ICC incrustado o genera un PSD en capas (Objetos Inteligentes + máscaras) sin tocar tus archivos originales. |
| **Interfaz y Docs Bilingües (EN / ES)** | Cambio instantáneo entre Inglés y Español en el panel, ventana de Ayuda integrada y sitio de documentación en GitHub Pages. |

## Instalación en Adobe Photoshop

Requiere **Adobe Photoshop 24.4+** (macOS o Windows).

### Opción A — Instalador desde Releases (`.ccx`)
1. Descarga `ig-frame-studio-vX.Y.Z.ccx` desde [Releases](https://github.com/PAumedes/ps-ig-studio/releases).
2. Haz doble clic en el archivo `.ccx` para instalarlo mediante Creative Cloud Desktop.
3. Abre **Plugins → IG Frame Studio** en Photoshop.

### Opción B — Modo Desarrollador (UXP Developer Tool)
```bash
git clone https://github.com/PAumedes/ps-ig-studio.git
cd ps-ig-studio
npm install
npm run build:uxp
```
1. Abre **Adobe UXP Developer Tool (UDT)** y ejecuta Photoshop.
2. Haz clic en **Add Plugin** → selecciona `dist-uxp/manifest.json` → pulsa **Load**.

## Vista Previa en Navegador y Desarrollo

```bash
npm install
npm run dev          # Vista previa interactiva en http://127.0.0.1:5173
npm run typecheck    # Verificación estricta de TypeScript
npm test             # Tests unitarios con Vitest (TDD)
npm run build        # Compila dist-web/ y dist-uxp/
```

## Documentación

- **[Inicio y Vista General](https://paumedes.github.io/ps-ig-studio/?lang=es)**
- **[Guías Paso a Paso](https://paumedes.github.io/ps-ig-studio/how-to.html?lang=es)**
- **[Ayuda y Referencia Completa](https://paumedes.github.io/ps-ig-studio/help.html?lang=es)**

## Licencia

[MIT](./LICENSE) © Patricio Aumedes
