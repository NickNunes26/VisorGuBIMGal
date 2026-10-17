import { ModelNotReadyError, type ModelId } from "../../../domain/models";
import type { BimRendererPort } from "../../ports/bim-renderer.port";
import type { ModelRegistry } from "./model-registry";

export class ToggleVisibilityUseCase {
  constructor(private readonly deps: { registry: ModelRegistry; renderer: BimRendererPort }) {}

  /** Si `visible` se omite, invierte el estado actual. Devuelve el estado final. */
  execute(id: ModelId, visible?: boolean): boolean {
    const { registry, renderer } = this.deps;
    const record = registry.get(id);
    if (record.status !== "ready") throw new ModelNotReadyError(id, record.status);
    const next = visible ?? !record.visible;
    renderer.setModelVisible(id, next);
    registry.update(id, { visible: next });
    return next;
  }
}
