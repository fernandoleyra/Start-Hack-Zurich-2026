import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { renameSync, rmSync, existsSync } from 'node:fs';

// npm run build   -> dist/, a normal static site (relative base, works from any folder).
// npm run export  -> export/u-save.html, ONE file with code, fonts and photos inside,
//                    to open offline by double-click and present full screen.
export default defineConfig(({ mode }) => {
  if (mode !== 'offline') {
    return { base: './', build: { target: 'es2020', chunkSizeWarningLimit: 1500 } };
  }
  return {
    base: './',
    publicDir: false, // the film needs nothing from public/ (scan and decoder are for the old scenes)
    plugins: [
      viteSingleFile(),
      {
        name: 'name-offline-file',
        closeBundle() {
          if (existsSync('export/index.html')) renameSync('export/index.html', 'export/u-save.html');
        },
      },
    ],
    build: { target: 'es2020', outDir: 'export', emptyOutDir: true, assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 4000 },
  };
});
