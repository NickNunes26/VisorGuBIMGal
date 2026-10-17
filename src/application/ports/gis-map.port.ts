export interface GisMapPort {
  initMap(containerId: string): void;
  addWmsLayer(url: string, layerName: string): Promise<void>;
  setMarker(coords: [number, number], label: string): void;
  drawPolygon(rings: [number, number][]): void;
  /** Elimina todos los marcadores y polígonos (no las capas base ni WMS). */
  clearOverlays(): void;
}
