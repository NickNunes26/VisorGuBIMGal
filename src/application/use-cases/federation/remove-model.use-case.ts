import type { ModelId } from "../../../domain/models";
import type { BimRendererPort } from "../../ports/bim-renderer.port";
import type { IfcParserPort } from "../../ports/ifc-parser.port";
import type { ModelRegistry } from "./model-registry";

export class RemoveModelUseCase {
  constructor(
    private readonly deps: {
      registry: ModelRegistry;
      parser: IfcParserPort;
      renderer: BimRendererPort;
    },
  ) {}

  async execute(id: ModelId): Promise<void> {
    const { registry, parser, renderer } = this.deps;
    const { status } = registry.get(id); // lanza ModelNotFoundError si no existe
    if (status === "queued" || status === "loading") {
      // Aún sin geometría ni modelo en el parser: LoadQueue / LoadIfcUseCase.run liberan al terminar.
      registry.remove(id);
      return;
    }
    await renderer.unloadGeometry(id);
    await parser.disposeModel(id);
    registry.remove(id);
  }
}
