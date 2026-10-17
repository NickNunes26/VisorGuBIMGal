import type { LoadedModelHandle } from "../application/ports";
import type { PackedModelMesh } from "../infrastructure/ifclite/geometry";
import type { DrawingDocument, SectionPlane } from "../domain/drawings";
import type { ElementFilter, ElementProperties, ElementRef, ModelId, SpatialNode } from "../domain/models";

/** Mensajes hilo principal -> worker. `id` correlaciona la respuesta. */
export type WorkerRequest = { id: number } & (
  | { op: "parse"; modelId: ModelId; fileName: string; buffer: ArrayBuffer }
  | { op: "dispose"; modelId: ModelId }
  | { op: "spatialTree"; modelId: ModelId }
  | { op: "elementProperties"; ref: ElementRef }
  | { op: "listElements"; filter: ElementFilter & { modelId: ModelId } }
  | { op: "section"; modelIds: ModelId[]; plane: SectionPlane }
  | { op: "mesh"; modelId: ModelId }
);

export interface WorkerResultMap {
  parse: LoadedModelHandle;
  dispose: void;
  spatialTree: SpatialNode;
  elementProperties: ElementProperties;
  listElements: ElementRef[];
  section: DrawingDocument;
  mesh: PackedModelMesh;
}

export interface SerializedError {
  name: string;
  message: string;
}

/** Mensajes worker -> hilo principal. */
export type WorkerMessage =
  | { kind: "response"; id: number; ok: true; result: unknown }
  | { kind: "response"; id: number; ok: false; error: SerializedError }
  | { kind: "progress"; modelId: ModelId; phase: string; percent: number };

/** Subconjunto común de Worker / MessagePort / DedicatedWorkerGlobalScope. */
export interface PortLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}
