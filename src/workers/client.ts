import type { DrawingGeneratorPort, IfcParserPort, LoadedModelHandle, PropertyReaderPort } from "../application/ports";
import type { DrawingDocument, SectionPlane } from "../domain/drawings";
import {
  DuplicateModelError,
  ModelNotFoundError,
  ModelNotReadyError,
  type ElementFilter,
  type ElementProperties,
  type ElementRef,
  type ModelId,
  type SpatialNode,
} from "../domain/models";
import { UnsupportedSectionPlaneError } from "../infrastructure/ifclite/drawing-2d";
import { InvalidIfcError } from "../infrastructure/ifclite/parser/ifclite-parser.adapter";
import type { IfcEngine, ModelGeometrySource, PackedModelMesh } from "./engine";
import type { PortLike, SerializedError, WorkerMessage, WorkerRequest, WorkerResultMap } from "./protocol";

export class WorkerCrashedError extends Error {
  constructor(reason: string) {
    super(`IFC worker terminated: ${reason}`);
    this.name = "WorkerCrashedError";
  }
}

/** Reconstruye los errores tipados que cruzan el límite del worker, para que `instanceof` siga funcionando. */
function rehydrate({ name, message }: SerializedError): Error {
  const proto: Record<string, object> = {
    ModelNotFoundError: ModelNotFoundError.prototype,
    DuplicateModelError: DuplicateModelError.prototype,
    ModelNotReadyError: ModelNotReadyError.prototype,
    InvalidIfcError: InvalidIfcError.prototype,
    UnsupportedSectionPlaneError: UnsupportedSectionPlaneError.prototype,
  };
  const err = new Error(message);
  if (proto[name]) Object.setPrototypeOf(err, proto[name]);
  err.name = name;
  return err;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export interface WorkerClientOptions {
  onProgress?: (modelId: ModelId, progress: { phase: string; percent: number }) => void;
  /** Se invoca en terminate() (p. ej. () => worker.terminate()). */
  onTerminate?: () => void;
}

type ClientPort = PortLike & { onerror?: ((e: unknown) => void) | null };

/** Proxy RPC: implementa los puertos IFClite delegando en un Worker. */
export class WorkerEngineClient implements IfcEngine {
  private nextId = 1;
  private readonly pending = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();
  private dead?: Error;

  readonly parser: IfcParserPort = {
    parseModel: async (modelId: ModelId, file: File): Promise<LoadedModelHandle> => {
      // El buffer se transfiere (no se copia): el hilo principal no retiene el IFC.
      const buffer = await file.arrayBuffer();
      return this.call("parse", { modelId, fileName: file.name, buffer }, [buffer]);
    },
    disposeModel: (modelId) => this.call("dispose", { modelId }),
  };

  readonly properties: PropertyReaderPort = {
    getSpatialTree: (modelId: ModelId): Promise<SpatialNode> => this.call("spatialTree", { modelId }),
    getElementProperties: (ref: ElementRef): Promise<ElementProperties> =>
      this.call("elementProperties", { ref }),
    listElements: (filter: ElementFilter & { modelId: ModelId }): Promise<ElementRef[]> =>
      this.call("listElements", { filter }),
  };

  readonly drawings: DrawingGeneratorPort = {
    generateSection: (modelIds: ModelId[], plane: SectionPlane): Promise<DrawingDocument> =>
      this.call("section", { modelIds, plane }),
  };

  readonly geometry: ModelGeometrySource = {
    getModelMesh: (modelId: ModelId): Promise<PackedModelMesh> => this.call("mesh", { modelId }),
  };

  constructor(
    private readonly port: ClientPort,
    private readonly options: WorkerClientOptions = {},
  ) {
    port.onmessage = (event) => this.onMessage(event.data as WorkerMessage);
    port.onerror = (e) => {
      const msg = (e as { message?: string } | undefined)?.message ?? "unknown error";
      this.fail(new WorkerCrashedError(msg));
    };
  }

  /** Detiene el worker y rechaza las peticiones en curso. */
  terminate(): void {
    this.fail(new WorkerCrashedError("terminated by client"));
    this.options.onTerminate?.();
  }

  private call<Op extends WorkerRequest["op"]>(
    op: Op,
    payload: DistributiveOmit<Extract<WorkerRequest, { op: Op }>, "id" | "op">,
    transfer: Transferable[] = [],
  ): Promise<WorkerResultMap[Op]> {
    if (this.dead) return Promise.reject(this.dead);
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: never) => void, reject });
      this.port.postMessage({ ...payload, op, id }, transfer);
    });
  }

  private onMessage(msg: WorkerMessage): void {
    if (msg.kind === "progress") {
      this.options.onProgress?.(msg.modelId, { phase: msg.phase, percent: msg.percent });
      return;
    }
    const p = this.pending.get(msg.id);
    if (!p) return;
    this.pending.delete(msg.id);
    if (msg.ok) p.resolve(msg.result as never);
    else p.reject(rehydrate(msg.error));
  }

  private fail(err: Error): void {
    this.dead = err;
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  }
}
