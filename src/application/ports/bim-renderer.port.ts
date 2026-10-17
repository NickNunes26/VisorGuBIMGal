import type { ElementRef, ModelId } from "../../domain/models";
import type { LoadedModelHandle } from "./ifc-parser.port";

export interface RendererCapabilities {
  backend: "webgpu" | "webgl" | "none";
  diagnostics?: string;
}

export interface BimRendererPort {
  init(canvas: HTMLCanvasElement): Promise<RendererCapabilities>;
  loadGeometry(modelId: ModelId, handle: LoadedModelHandle): Promise<void>;
  unloadGeometry(modelId: ModelId): Promise<void>;
  setModelVisible(modelId: ModelId, visible: boolean): void;
  /** `null` restaura la visibilidad completa. */
  isolateElements(refs: ElementRef[] | null): void;
  setCameraView(view: "orbit" | "top" | "front" | "fit-all"): void;
  highlightElement(ref: ElementRef | null): void;
}
