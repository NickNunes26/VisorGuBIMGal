import type { CoordinateReference } from "../../domain/coordinates";
import type { ModelId, ModelUnits } from "../../domain/models";

export interface LoadedModelHandle {
  modelId: ModelId;
  schema: string; // IFC2X3 | IFC4 | ...
  units: ModelUnits;
  coordinateReference?: CoordinateReference;
  elementCount: number;
}

export interface IfcParserPort {
  parseModel(modelId: ModelId, file: File): Promise<LoadedModelHandle>;
  disposeModel(modelId: ModelId): Promise<void>;
}
