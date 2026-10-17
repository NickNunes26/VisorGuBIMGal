import type { Mat4 } from "./affine";

/** Parámetros de IfcMapConversion (IFC4). */
export interface MapConversionParams {
  eastings: number;
  northings: number;
  orthogonalHeight: number;
  xAxisAbscissa?: number; // por defecto 1
  xAxisOrdinate?: number; // por defecto 0
  scale?: number; // por defecto 1
}

/** Construye localToMap (column-major) desde IfcMapConversion. Rotación y escala en el plano XY. */
export function localToMapFromMapConversion(p: MapConversionParams): Mat4 {
  const s = p.scale ?? 1;
  const ax = p.xAxisAbscissa ?? 1;
  const ay = p.xAxisOrdinate ?? 0;
  const norm = Math.hypot(ax, ay);
  if (norm === 0) throw new Error("IfcMapConversion: eje X degenerado (abscisa y ordenada nulas)");
  const cos = ax / norm;
  const sin = ay / norm;
  return [
    s * cos, s * sin, 0, 0,
    -s * sin, s * cos, 0, 0,
    0, 0, s, 0,
    p.eastings, p.northings, p.orthogonalHeight, 1,
  ];
}
