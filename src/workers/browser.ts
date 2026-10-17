/** Crea el Worker de IFClite. Solo para navegador (Vite resuelve new URL(..., import.meta.url)). */
export function createIfcliteWorker(): Worker {
  return new Worker(new URL("./ifclite.worker.ts", import.meta.url), { type: "module" });
}
