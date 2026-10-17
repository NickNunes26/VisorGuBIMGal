import type { SectionAxis } from "@ifc-lite/drawing-2d";
import type { SectionPlane } from "../../../domain/drawings";

export class UnsupportedSectionPlaneError extends Error {
  constructor(plane: SectionPlane) {
    super(
      `Unsupported section plane (${plane.a}, ${plane.b}, ${plane.c}, ${plane.d}): ` +
        "@ifc-lite/drawing-2d@4.2.0 only cuts along the X, Y or Z axis",
    );
    this.name = "UnsupportedSectionPlaneError";
  }
}

export interface AxisSection {
  axis: SectionAxis;
  position: number;
  flipped: boolean;
}

const EPS = 1e-9;

/**
 * IFClite trabaja en coordenadas mundo Y-arriba: (x, y, z)_mundo = (x, z, -y)_IFC.
 * Plano IFC Ax + By + Cz + D = 0  ->  corte alineado a un eje del mundo IFClite:
 *   C (vertical, planta) -> eje "y";  A -> eje "x";  B -> eje "z" con posición invertida.
 * Solo se admiten normales axiales; un plano oblicuo se rechaza en lugar de aproximarlo en silencio.
 */
export function toAxisSection(plane: SectionPlane): AxisSection {
  const { a, b, c, d } = plane;
  if (![a, b, c, d].every(Number.isFinite)) throw new UnsupportedSectionPlaneError(plane);
  const nonZero = [a, b, c].filter((v) => Math.abs(v) > EPS);
  if (nonZero.length !== 1) throw new UnsupportedSectionPlaneError(plane);

  if (Math.abs(c) > EPS) return { axis: "y", position: -d / c, flipped: c < 0 };
  if (Math.abs(a) > EPS) return { axis: "x", position: -d / a, flipped: a < 0 };
  // y_IFC = -d/b  =>  z_mundo = d/b ; la normal +Y_IFC es -Z_mundo.
  return { axis: "z", position: d / b, flipped: b > 0 };
}
