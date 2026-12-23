<div align="center">

<img src="docs/assets/borde-icon.svg" alt="Borde" width="76" height="76" />

# Borde

**Enmarcado fotográfico editorial y minimalista para Adobe Photoshop (UXP).**  
Relaciones de aspecto para Instagram, duplas y trípticos, passe-partout de galería, marcos Polaroid 600 y Fujifilm Instax, película 35mm y grano analógico no destructivo.

[![CI](https://github.com/PAumedes/borde/actions/workflows/ci.yml/badge.svg)](https://github.com/PAumedes/borde/actions/workflows/ci.yml)
[![Docs](https://github.com/PAumedes/borde/actions/workflows/pages.yml/badge.svg)](https://paumedes.github.io/borde/?lang=es)
[![Licencia: MIT](https://img.shields.io/badge/Licencia-MIT-blue.svg)](LICENSE)
[![Photoshop UXP](https://img.shields.io/badge/Photoshop-UXP%20v24.4%2B-31A8FF.svg)](https://developer.adobe.com/photoshop/uxp/)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20ES-22c55e.svg)](README.md)

**[Probar App en Vivo](https://paumedes.github.io/borde/app/?lang=es)** · **[Descargar Plugin (.ccx)](https://github.com/PAumedes/borde/releases/latest)** · **[English](README.md)** · **[Español](README.es.md)** · **[Guías Paso a Paso](https://paumedes.github.io/borde/how-to.html?lang=es)** · **[Ayuda y Referencia](https://paumedes.github.io/borde/help.html?lang=es)**

</div>

---

## Vista Previa

<p align="center">
  <img src="docs/assets/screenshot-layout.png" alt="Borde — Tríptico editorial y Passe-Partout" width="100%" />
</p>

| Marcos Polaroid e Instax | Interfaz en Español (`ES`) |
| :---: | :---: |
| <img src="docs/assets/screenshot-polaroid.png" alt="Marcos Polaroid 600 e Instax" width="100%" /> | <img src="docs/assets/screenshot-es.png" alt="Interfaz en español de Borde" width="100%" /> |

---

## Qué incluye Borde

- **Marcos instantáneos, diapositivas y película**: Polaroid 600, Fujifilm Instax Mini, Square y Wide, diapositivas Kodak Ektachrome y tiras perforadas de 35 y 70 mm. Un solo panel de película abarca todo el ancho del lienzo. Photoshop usa marcos editables simplificados; las texturas escaneadas, las marcas del borde y los sellos de diapositiva son exclusivos de la web.
- **Passe-Partout de Galería**: Margen exterior uniforme, desfase inferior estilo museo, separación interna, filete interior fino y fondo blanco, negro, crema o tomado de tu foto (en vista previa web).
- **Duplas, Trípticos y Grilla 2×2 (Varias Fotos o Una Foto)**: Simple, Lado a Lado, Apilada, Entera + Detalle, 3 Columnas, 3 Filas, Destacada Izq., Destacada Sup. y Grilla 2×2 — con Intercambiar / Rotar paneles en un clic.
- **Carruseles Continuos de Instagram (2–10 Diapositivas)**: Divide panorámicas o secuencias en 2–10 diapositivas continuas con guías monocromáticas sutiles en vista previa, exportación JPEG por diapositiva y guías verticales en Photoshop (modo PSD).
- **Preajustes Visuales y Control Preciso**: Pestaña dedicada de **Preajustes** con tarjetas de vista previa para estilos curados y propios, arrastrar y soltar fotos sobre cualquier panel, doble clic en deslizadores para restablecer, Deshacer/Restaurar y atajos de teclado (`1–4`, flechas, `+/-`, `0`).
- **Relaciones de Aspecto para Instagram**: `4:5` (`1080×1350`), `3:4` (`1080×1440`), `1:1` (`1080×1080`), `1.91:1` (`1080×566`), `9:16` (`1080×1920`) y dimensiones personalizadas en píxeles.
- **Grano de Película No Destructivo**: Cantidad, Tamaño, Rugosidad, modo Monocromático y *Solo Fotos* vs *Lienzo Completo* — en Photoshop como capa de gris neutro al 50% en modo Luz Suave.
- **Exportación Segura**: Exporta JPEG sRGB de 8 bits o crea un documento nuevo en capas en Photoshop (Objetos Inteligentes + máscaras) sin modificar jamás tus archivos originales.
- **Bilingüe (`EN` / `ES`)**: Cambio inmediato de idioma en la aplicación, la ayuda integrada y la web de documentación.

---

## Instalación

### Compilar y cargar con UXP Developer Tool (recomendado)
```bash
git clone https://github.com/PAumedes/borde.git
cd borde
npm install
npm run build:uxp
```
En **UXP Developer Tool**, pulsa **Add Plugin**, selecciona `dist-uxp/manifest.json` y pulsa **Load**. En **Adobe Photoshop (v24.4+)**, abre **Plugins → Borde**.

Si hay un archivo `borde-vX.Y.Z.ccx` en [GitHub Releases](https://github.com/PAumedes/borde/releases), también puedes instalarlo con doble clic mediante Creative Cloud Desktop.

---

## Licencia

[MIT](LICENSE) © Patricio Aumedes
