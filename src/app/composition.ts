import type { BimRendererPort, CoordinateServicePort, ExportPort } from "../application/ports";
import {
  IsolateElementsUseCase,
  LoadIfcUseCase,
  LoadQueue,
  ModelRegistry,
  RemoveModelUseCase,
  ToggleVisibilityUseCase,
} from "../application/use-cases/federation";
import {
  FilterByClassUseCase,
  GetElementPropertiesUseCase,
  GetSpatialTreeUseCase,
} from "../application/use-cases/properties";
import { Proj4CoordinateService } from "../infrastructure/coordinates-proj4";
import { DrawingExporter } from "../infrastructure/export";
import { createLocalEngine, type IfcEngine } from "../workers/engine";

export interface AppOptions {
  /** Renderer inyectado (WebGPU en el navegador, simulado en tests). */
  renderer: BimRendererPort;
  newModelId?: () => string;
  loadConcurrency?: number;
  /**
   * Motor IFClite (parser + propiedades + planos). Por defecto corre en el hilo actual;
   * en el navegador pásese `new WorkerEngineClient(createIfcliteWorker())` para no bloquear la UI.
   */
  engine?: IfcEngine;
}

/** Composition root: único lugar que instancia adaptadores concretos y los conecta a los casos de uso. */
export function createApp(options: AppOptions) {
  const { parser, properties, drawings, geometry } = options.engine ?? createLocalEngine();
  const registry = new ModelRegistry();
  const exporter: ExportPort = new DrawingExporter();
  const coordinates: CoordinateServicePort = new Proj4CoordinateService();

  let counter = 0;
  const newModelId = options.newModelId ?? (() => `model-${++counter}`);
  const { renderer } = options;
  const loadIfc = new LoadIfcUseCase({ registry, parser, renderer, newModelId });

  return {
    registry,
    coordinates,
    drawings,
    geometry,
    exporter,
    useCases: {
      loadQueue: new LoadQueue({ loader: loadIfc, registry }, options.loadConcurrency ?? 1),
      removeModel: new RemoveModelUseCase({ registry, parser, renderer }),
      toggleVisibility: new ToggleVisibilityUseCase({ registry, renderer }),
      isolateElements: new IsolateElementsUseCase({ registry, renderer }),
      getSpatialTree: new GetSpatialTreeUseCase(properties),
      getElementProperties: new GetElementPropertiesUseCase(properties),
      filterByClass: new FilterByClassUseCase(properties),
    },
  };
}

export type App = ReturnType<typeof createApp>;
