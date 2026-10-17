import { elementKey, type ElementRef, type ModelId } from "../../../domain/models";
import type { PropertyReaderPort } from "../../ports/property-reader.port";

export class FilterByClassUseCase {
  constructor(private readonly reader: PropertyReaderPort) {}

  /** Elementos de las clases IFC dadas en los modelos indicados, sin duplicados. */
  async execute(modelIds: ModelId[], ifcClasses: string[]): Promise<ElementRef[]> {
    if (ifcClasses.length === 0) return [];
    const perModel = await Promise.all(
      modelIds.map((modelId) => this.reader.listElements({ modelId, ifcClasses })),
    );
    const seen = new Map<string, ElementRef>();
    for (const ref of perModel.flat()) seen.set(elementKey(ref), ref);
    return [...seen.values()];
  }
}
