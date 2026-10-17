# 080 — Despliegue y entorno de ejecución

- **Hosting:** Vercel, sitio estático (`vite build` → `dist/`).
- **Cabeceras obligatorias** (`vercel.json`, y `vite.config.ts` en dev): `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless` → habilita `SharedArrayBuffer` para los hilos WASM (RSK-02). Verificadas en CI.
- **Composition root:** `src/app/composition.ts` (`createApp({ renderer })`). El renderer se inyecta: WebGPU en navegador (Dev 02), simulado en tests.
- **WebGPU:** detectar antes de inicializar y mostrar diagnóstico; el fallback WebGL es decisión y prueba independientes (SPEC §10).
- **Node:** CI usa Node 22. El Spike se validó en Node 24; las pruebas de integración corren WASM en Node.
- **Previews:** cada PR genera un Preview Deployment de Vercel.
- **Web Worker (hecho):** `src/workers/`. `serveIfclite(port)` aloja parser, lector de propiedades y generador de planos; `WorkerEngineClient` implementa `IfcParserPort`/`PropertyReaderPort`/`DrawingGeneratorPort` por RPC (`protocol.ts`). El IFC se **transfiere** (ArrayBuffer), no se copia; los errores tipados (`ModelNotFoundError`, `InvalidIfcError`, `UnsupportedSectionPlaneError`…) se reconstruyen para que `instanceof` funcione; progreso de parseo por mensajes; `terminate()`/`onerror` rechazan lo pendiente con `WorkerCrashedError`. Navegador: `new WorkerEngineClient(createIfcliteWorker())`.
- **Verificado:** protocolo por MessageChannel y worker_threads real (el hilo principal sigue respondiendo durante un parseo de 40k entidades). **Sin verificar:** empaquetado del worker con Vite y ejecución en navegador real.
- **Pendiente:** presupuesto de memoria por modelo; el renderer (Dev 02) necesita geometría en el hilo principal/GPU, aún no integrada con el worker.
