import { GeometryProcessor, type GeometryResult, type MeshData } from "@ifc-lite/geometry";
import type { ModelId } from "../../../domain/models";
import type { IfcliteModelStore } from "../store/model-store";

/** Fuente de mallas 3D por modelo. Abstracción para poder inyectar mallas del renderer o de tests. */
export interface MeshProvider {
  getMeshes(modelId: ModelId): Promise<MeshData[]>;
  invalidate(modelId: ModelId): void;
}

/**
 * Obtiene las mallas reprocesando los bytes fuente del IfcDataStore con GeometryProcessor.
 * Cachea por modelo; llamar a `invalidate` al retirar el modelo para liberar memoria.
 */
export class StoreMeshProvider implements MeshProvider {
  private readonly cache = new Map<ModelId, Promise<GeometryResult>>();
  private processor?: Promise<GeometryProcessor>;

  constructor(private readonly models: IfcliteModelStore) {}

  async getMeshes(modelId: ModelId): Promise<MeshData[]> {
    return (await this.getGeometry(modelId)).meshes;
  }

  /** Resultado completo (mallas + `coordinateInfo` con los desplazamientos RTC aplicados por IFClite). */
  getGeometry(modelId: ModelId): Promise<GeometryResult> {
    let cached = this.cache.get(modelId);
    if (!cached) {
      cached = this.compute(modelId);
      this.cache.set(modelId, cached);
      cached.catch(() => this.cache.delete(modelId)); // no cachear fallos
    }
    return cached;
  }

  invalidate(modelId: ModelId): void {
    this.cache.delete(modelId);
  }

  private async compute(modelId: ModelId): Promise<GeometryResult> {
    const store = this.models.get(modelId);
    this.processor ??= (async () => {
      const p = new GeometryProcessor();
      await p.init();
      return p;
    })();
    const processor = await this.processor;
    const bytes = store.source.materialize();
    return processor.process(bytes);
  }
}
