import type { ModelId } from "../../../domain/models";
import type { LoadIfcUseCase } from "./load-ifc.use-case";
import type { ModelRegistry } from "./model-registry";

/**
 * Cola de cargas con concurrencia limitada (SPEC §10, RSK-03): evita picos de memoria
 * al soltar varios IFC grandes a la vez. Los modelos aparecen como "queued" de inmediato.
 */
export class LoadQueue {
  private readonly pending: Array<() => Promise<void>> = [];
  private active = 0;

  constructor(
    private readonly deps: { loader: LoadIfcUseCase; registry: ModelRegistry },
    private readonly concurrency = 1,
  ) {
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError("concurrency must be an integer >= 1");
  }

  /** Registra los ficheros y devuelve sus ids al instante; `done` resuelve cuando todos terminan (ok o error). */
  enqueue(files: File[]): { ids: ModelId[]; done: Promise<void> } {
    const runs = files.map((file) => {
      const id = this.deps.loader.register(file);
      const run = new Promise<void>((resolve) => {
        this.pending.push(async () => {
          // Si el usuario retiró el modelo mientras esperaba, no se carga.
          if (this.deps.registry.has(id)) await this.deps.loader.run(id, file);
          resolve();
        });
      });
      return { id, run };
    });
    this.pump();
    return { ids: runs.map((r) => r.id), done: Promise.all(runs.map((r) => r.run)).then(() => undefined) };
  }

  get queued(): number {
    return this.pending.length;
  }

  private pump(): void {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const job = this.pending.shift()!;
      this.active++;
      void job()
        .catch(() => undefined) // run() no lanza; defensa para no bloquear la cola
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
