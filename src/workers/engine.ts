import type { DrawingGeneratorPort, IfcParserPort, LoadedModelHandle, PropertyReaderPort } from "../application/ports";
import type { ModelId } from "../domain/models";
import { IfcliteDrawingGenerator, StoreMeshProvider } from "../infrastructure/ifclite/drawing-2d";
import { packModelMesh, type PackedModelMesh } from "../infrastructure/ifclite/geometry";
import { IfcliteParserAdapter, type ParserAdapterOptions } from "../infrastructure/ifclite/parser/ifclite-parser.adapter";
import { IfclitePropertyReader } from "../infrastructure/ifclite/store/ifclite-property-reader";
import { IfcliteModelStore } from "../infrastructure/ifclite/store/model-store";

export type { PackedModelMesh };

/** Teselado 3D de un modelo para el visor (coordenadas IFC absolutas). */
export interface ModelGeometrySource {
  getModelMesh(modelId: ModelId): Promise<PackedModelMesh>;
}

/** Los puertos que dependen de IFClite. Pueden vivir en el hilo principal o en un Worker. */
export interface IfcEngine {
  parser: IfcParserPort;
  properties: PropertyReaderPort;
  drawings: DrawingGeneratorPort;
  geometry: ModelGeometrySource;
}

export interface LocalEngine extends IfcEngine {
  parseBuffer(modelId: ModelId, fileName: string, buffer: ArrayBuffer): Promise<LoadedModelHandle>;
}

/** Motor IFClite en el hilo actual. Es lo que ejecuta el Worker y también el modo "inline". */
export function createLocalEngine(options: ParserAdapterOptions = {}): LocalEngine {
  const models = new IfcliteModelStore();
  const meshes = new StoreMeshProvider(models);
  const adapter = new IfcliteParserAdapter(models, options);
  return {
    parser: {
      parseModel: (id, file) => adapter.parseModel(id, file),
      // Al liberar un modelo también se descartan sus mallas cacheadas.
      disposeModel: async (id) => {
        meshes.invalidate(id);
        await adapter.disposeModel(id);
      },
    },
    parseBuffer: (id, name, buffer) => adapter.parseBuffer(id, name, buffer),
    properties: new IfclitePropertyReader(models),
    drawings: new IfcliteDrawingGenerator(meshes),
    // Comparte la caché de teselado con los planos: cada modelo se procesa una sola vez.
    geometry: {
      getModelMesh: async (id) => packModelMesh(await meshes.getGeometry(id)),
    },
  };
}
