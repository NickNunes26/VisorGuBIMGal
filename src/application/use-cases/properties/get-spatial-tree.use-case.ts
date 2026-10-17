import type { ModelId, SpatialNode } from "../../../domain/models";
import type { PropertyReaderPort } from "../../ports/property-reader.port";

export class GetSpatialTreeUseCase {
  constructor(private readonly reader: PropertyReaderPort) {}

  execute(modelId: ModelId): Promise<SpatialNode> {
    return this.reader.getSpatialTree(modelId);
  }
}

/** Utilidad pura: recorre el árbol en profundidad y devuelve los nodos de un tipo. */
export function findSpatialNodes(root: SpatialNode, type: SpatialNode["type"]): SpatialNode[] {
  const out: SpatialNode[] = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.type === type) out.push(node);
    for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
  }
  return out;
}
