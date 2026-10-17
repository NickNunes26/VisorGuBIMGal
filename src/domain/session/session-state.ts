import type { ModelRecord } from "../models/model-record";

export interface CameraState {
  position: [number, number, number];
  target: [number, number, number];
}

export interface GisLayerConfig {
  id: string;
  kind: "wms" | "wmts" | "basemap";
  url: string;
  layerName?: string;
  enabled: boolean;
}

export interface SessionState {
  version: 1;
  models: ModelRecord[];
  camera?: CameraState;
  gisLayers: GisLayerConfig[];
}
