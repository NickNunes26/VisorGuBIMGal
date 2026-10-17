import type { CoordinateReference } from "../coordinates/coordinate-reference";
import type { ModelId } from "./ids";

export type ModelStatus = "queued" | "loading" | "ready" | "error";
export type ModelUnits = "m" | "mm" | "unknown";

export interface ModelRecord {
  id: ModelId;
  fileName: string;
  schema?: string;
  status: ModelStatus;
  visible: boolean;
  color?: string;
  units: ModelUnits;
  coordinateReference?: CoordinateReference;
  /** Transformación visual manual (no reescribe el IFC). Matriz 4x4 column-major. */
  displayTransform?: number[];
  errorMessage?: string;
}
