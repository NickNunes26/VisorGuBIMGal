import { defineConfig, type Plugin } from 'vite';

const ifcliteGeometryWorkerExtFix = (): Plugin => ({
  name: 'ifclite-geometry-worker-ext-fix',
  resolveId(source, importer) {
    if (
      source.endsWith('geometry.worker.ts') &&
      importer &&
      importer.includes('@ifc-lite')
    ) {
      return source.replace(/\.worker\.ts$/, '.worker.js');
    }
    return null;
  },
  transform(code, id) {
    if (id.includes('@ifc-lite') && code.includes('./geometry.worker.ts')) {
      return {
        code: code.replace('./geometry.worker.ts', './geometry.worker.js'),
        map: null,
      };
    }
    return null;
  },
});

export default defineConfig({
  plugins: [ifcliteGeometryWorkerExtFix()],
  // Sin pre-bundle: el glue de @ifc-lite/wasm resuelve `ifc-lite_bg.wasm` junto a sí mismo;
  // desde `node_modules/.vite/deps/` el servidor devolvería el HTML de fallback.
  optimizeDeps: {
    exclude: ['@ifc-lite/wasm'],
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  worker: {
    format: 'es',
    // El bundle del worker propio (src/workers) importa @ifc-lite/geometry: necesita el mismo arreglo.
    plugins: () => [ifcliteGeometryWorkerExtFix()],
  },
  build: {
    target: 'esnext',
  },
});
