export interface CoordinateReference {
  crsId?: string; // por ejemplo "EPSG:25829" si se ha verificado
  source: "ifc-map-conversion" | "user-defined" | "unknown";
  /** Matriz 4x4 column-major: coordenadas locales IFC -> CRS proyectado. */
  localToMap?: number[];
  verticalDatum?: string;
  confidence: "verified" | "user-supplied" | "unknown";
}
