import { ModelNotReadyError, type ElementRef } from "../../../domain/models";
import type { BimRendererPort } from "../../ports/bim-renderer.port";
import type { ModelRegistry } from "./model-registry";

export class IsolateElementsUseCase {
  constructor(private readonly deps: { registry: ModelRegistry; renderer: BimRendererPort }) {}

  /** `null` o lista vacía restaura la visibilidad completa. */
  execute(refs: ElementRef[] | null): void {
    const { registry, renderer } = this.deps;
    if (!refs || refs.length === 0) {
      renderer.isolateElements(null);
      return;
    }
    for (const modelId of new Set(refs.map((r) => r.modelId))) {
      const record = registry.get(modelId);
      if (record.status !== "ready") throw new ModelNotReadyError(modelId, record.status);
    }
    renderer.isolateElements(refs);
  }
}
