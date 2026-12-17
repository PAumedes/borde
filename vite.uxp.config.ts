import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function uxpBundlePlugin(): Plugin {
  return {
    name: "uxp-bundle-assets",
    closeBundle() {
      const outDir = resolve(__dirname, "dist-uxp");
      mkdirSync(outDir, { recursive: true });
      copyFileSync(
        resolve(__dirname, "manifest.json"),
        resolve(outDir, "manifest.json")
      );
      const iconsSrc = resolve(__dirname, "icons");
      if (existsSync(iconsSrc)) {
        cpSync(iconsSrc, resolve(outDir, "icons"), { recursive: true });
      }
      const uxpHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IG Frame Studio</title>
    <link rel="stylesheet" href="./style.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="./index.js"></script>
  </body>
</html>
`;
      writeFileSync(resolve(outDir, "index.html"), uxpHtml, "utf-8");
    },
  };
}

export default defineConfig({
  plugins: [react(), uxpBundlePlugin()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    outDir: "dist-uxp",
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, "src/main.tsx"),
      name: "IGFrameStudio",
      formats: ["iife"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: ["photoshop", "uxp"],
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith(".css")) {
            return "style.css";
          }
          return "[name][extname]";
        },
      },
    },
  },
});
