import type {
  ElementFilter,
  ElementProperties,
  ElementRef,
  ModelId,
  SpatialNode,
} from "../../domain/models";

export interface PropertyReaderPort {
  getSpatialTree(modelId: ModelId): Promise<SpatialNode>;
  getElementProperties(ref: ElementRef): Promise<ElementProperties>;
  listElements(filter: ElementFilter & { modelId: ModelId }): Promise<ElementRef[]>;
}
