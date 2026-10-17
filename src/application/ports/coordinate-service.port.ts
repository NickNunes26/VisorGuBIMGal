import type { CoordinateReference } from "../../domain/coordinates";

export interface CoordinateServicePort {
  /** Local IFC -> [lon, lat] (EPSG:4326). `null` si la referencia no es fiable. */
  localToLonLat(ref: CoordinateReference, local: [number, number, number]): [number, number] | null;
  lonLatToLocal(ref: CoordinateReference, lonLat: [number, number]): [number, number] | null;
}
