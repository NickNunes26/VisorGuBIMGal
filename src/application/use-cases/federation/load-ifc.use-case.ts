import type { ModelId } from "../../../domain/models";
import type { BimRendererPort } from "../../ports/bim-renderer.port";
import type { IfcParserPort } from "../../ports/ifc-parser.port";
import type { ModelRegistry } from "./model-registry";

export interface LoadIfcDeps {
  registry: ModelRegistry;
  parser: IfcParserPort;
  renderer: BimRendererPort;
  newModelId: () => ModelId;
}

export class LoadIfcUseCase {
  constructor(private readonly deps: LoadIfcDeps) {}

  /** Devuelve el id; si falla queda registrado con status "error". */
  async execute(file: File): Promise<ModelId> {
    const id = this.register(file);
    await this.run(id, file);
    return id;
  }

  /** Registra el modelo como "queued" para que la UI lo muestre antes de empezar a cargar. */
  register(file: File): ModelId {
    const id = this.deps.newModelId();
    this.deps.registry.add({ id, fileName: file.name, status: "queued", visible: true, units: "unknown" });
    return id;
  }

  /** Carga un modelo previamente registrado. Nunca lanza: los fallos quedan en el registro. */
  async run(id: ModelId, file: File): Promise<void> {
    const { registry, parser, renderer } = this.deps;
    registry.update(id, { status: "loading" });
    try {
      const handle = await parser.parseModel(id, file);
      // El usuario lo retiró durante el parseo: liberar sin llegar a mostrarlo.
      if (!registry.has(id)) {
        await parser.disposeModel(id).catch(() => undefined);
        return;
      }
      await renderer.loadGeometry(id, handle);
      registry.update(id, {
        status: "ready",
        schema: handle.schema,
        units: handle.units,
        coordinateReference: handle.coordinateReference,
      });
    } catch (err) {
      // Libera lo que haya quedado a medias; un fallo de limpieza no debe ocultar el error original.
      await parser.disposeModel(id).catch(() => undefined);
      await renderer.unloadGeometry(id).catch(() => undefined);
      if (!registry.has(id)) return; // retirado mientras tanto
      registry.update(id, {
        status: "error",
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
