import { IfcParser, extractGeoreferencingOnDemand, type IfcDataStore } from "@ifc-lite/parser";
import type { IfcParserPort, LoadedModelHandle } from "../../../application/ports";
import type { CoordinateReference } from "../../../domain/coordinates";
import { DuplicateModelError, type ModelId, type ModelUnits } from "../../../domain/models";
import type { IfcliteModelStore } from "../store/model-store";

export function unitsFromScale(scale: number | undefined): ModelUnits {
  if (scale === 1) return "m";
  if (scale === 0.001) return "mm";
  return "unknown";
}

/** Traduce la georreferencia de IFClite al tipo de dominio. No inventa CRS: sin EPSG reconocible la confianza es "unknown". */
export function coordinateReferenceFromStore(store: IfcDataStore): CoordinateReference | undefined {
  const geo = extractGeoreferencingOnDemand(store);
  if (!geo?.hasGeoreference) return undefined;
  const name = geo.projectedCRS?.name?.trim().toUpperCase();
  const epsg = name && /^EPSG:\d+$/.test(name) ? name : undefined;
  const matrix = geo.transformMatrix?.length === 16 ? [...geo.transformMatrix] : undefined;
  return {
    crsId: epsg,
    source: "ifc-map-conversion",
    localToMap: matrix,
    verticalDatum: geo.projectedCRS?.verticalDatum,
    confidence: epsg && matrix ? "verified" : "unknown",
  };
}

export class InvalidIfcError extends Error {
  constructor(fileName: string, reason: string) {
    super(`Not a valid IFC file (${fileName}): ${reason}`);
    this.name = "InvalidIfcError";
  }
}

export interface ParseProgress {
  phase: string;
  percent: number;
}

export interface ParserAdapterOptions {
  onProgress?: (modelId: ModelId, progress: ParseProgress) => void;
}

export class IfcliteParserAdapter implements IfcParserPort {
  constructor(
    private readonly models: IfcliteModelStore,
    private readonly options: ParserAdapterOptions = {},
  ) {}

  async parseModel(modelId: ModelId, file: File): Promise<LoadedModelHandle> {
    if (this.models.has(modelId)) throw new DuplicateModelError(modelId);
    return this.parseBuffer(modelId, file.name, await file.arrayBuffer());
  }

  /** Variante sin File: permite recibir un ArrayBuffer transferido desde el hilo principal sin copiarlo. */
  async parseBuffer(modelId: ModelId, fileName: string, buffer: ArrayBuffer): Promise<LoadedModelHandle> {
    if (this.models.has(modelId)) throw new DuplicateModelError(modelId);
    // El ArrayBuffer solo vive durante el parseo; el store conserva su propia copia comprimida/por bloques.
    const store = await new IfcParser().parseColumnar(buffer, {
      onProgress: this.options.onProgress && ((p) => this.options.onProgress!(modelId, p)),
    });
    if (!store.entityCount) throw new InvalidIfcError(fileName, "no entities found");
    if (!store.spatialHierarchy?.project) throw new InvalidIfcError(fileName, "no IfcProject");
    this.models.set(modelId, store);
    return {
      modelId,
      schema: store.schemaVersion,
      units: unitsFromScale(store.lengthUnitScale),
      coordinateReference: coordinateReferenceFromStore(store),
      elementCount: store.entityCount,
    };
  }

  async disposeModel(modelId: ModelId): Promise<void> {
    this.models.delete(modelId); // idempotente; la memoria WASM/JS se libera al soltar la referencia
  }
}
