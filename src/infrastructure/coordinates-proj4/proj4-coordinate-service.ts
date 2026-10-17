import proj4 from "proj4";
import type { CoordinateServicePort } from "../../application/ports";
import type { CoordinateReference } from "../../domain/coordinates";
import { applyMat4, invertAffine } from "./affine";

/** Definiciones proj4 de los CRS más habituales en Galicia/España. Ampliable con registerCrs. */
const DEFAULT_DEFS: Record<string, string> = {
  "EPSG:25829": "+proj=utm +zone=29 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs",
  "EPSG:25830": "+proj=utm +zone=30 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs",
  "EPSG:25831": "+proj=utm +zone=31 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs",
};

export class Proj4CoordinateService implements CoordinateServicePort {
  constructor(extraDefs: Record<string, string> = {}) {
    for (const [code, def] of Object.entries({ ...DEFAULT_DEFS, ...extraDefs })) this.registerCrs(code, def);
  }

  registerCrs(code: string, definition: string): void {
    proj4.defs(code, definition);
  }

  /** Solo hay conversión si la referencia es utilizable: matriz + CRS conocido + confianza no "unknown". */
  private usable(ref: CoordinateReference): ref is CoordinateReference & { crsId: string; localToMap: number[] } {
    return (
      ref.confidence !== "unknown" &&
      !!ref.crsId &&
      ref.localToMap?.length === 16 &&
      ref.localToMap.every(Number.isFinite) &&
      !!proj4.defs(ref.crsId)
    );
  }

  localToLonLat(ref: CoordinateReference, local: [number, number, number]): [number, number] | null {
    if (!this.usable(ref)) return null;
    const [e, n] = applyMat4(ref.localToMap, local);
    const [lon, lat] = proj4(ref.crsId, "EPSG:4326", [e, n]);
    return Number.isFinite(lon) && Number.isFinite(lat) ? [lon, lat] : null;
  }

  lonLatToLocal(ref: CoordinateReference, lonLat: [number, number]): [number, number] | null {
    if (!this.usable(ref)) return null;
    const inv = invertAffine(ref.localToMap);
    if (!inv) return null;
    const [e, n] = proj4("EPSG:4326", ref.crsId, lonLat);
    const [x, y] = applyMat4(inv, [e, n, 0]);
    return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  }
}
