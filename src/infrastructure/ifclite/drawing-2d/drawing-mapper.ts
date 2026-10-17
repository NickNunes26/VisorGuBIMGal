import type { Drawing2D, DrawingLine } from "@ifc-lite/drawing-2d";
import type { DrawingEntity, DrawingLayer } from "../../../domain/drawings";

export const LAYER_CUT = "IFC-CUT";
export const LAYER_PROJECTION = "IFC-PROJECTION";
export const LAYER_HIDDEN = "IFC-HIDDEN";
export const LAYER_HATCH = "IFC-HATCH";
export const LAYER_ANNOTATIONS = "ANNOTATIONS";

const finite = (p: { x: number; y: number }) => Number.isFinite(p.x) && Number.isFinite(p.y);

function layerOfLine(l: DrawingLine): string {
  if (l.category === "annotation") return LAYER_ANNOTATIONS;
  if (l.category === "cut") return LAYER_CUT;
  if (l.category === "hidden" || l.visibility === "hidden") return LAYER_HIDDEN;
  return LAYER_PROJECTION; // projection, silhouette, crease, boundary
}

export interface MapOptions {
  /** Invierte Y: en planta el eje Z del mundo IFClite es -Y de IFC. */
  flipY?: boolean;
}

/** Drawing2D (IFClite) -> capas neutrales del dominio. Las capas vacías se omiten. */
export function mapDrawingToLayers(drawing: Drawing2D, opts: MapOptions = {}): DrawingLayer[] {
  const pt = (p: { x: number; y: number }): [number, number] => [p.x, opts.flipY ? -p.y : p.y];
  const layers = new Map<string, DrawingEntity[]>(
    [LAYER_CUT, LAYER_PROJECTION, LAYER_HIDDEN, LAYER_HATCH, LAYER_ANNOTATIONS].map((n) => [n, []]),
  );

  for (const l of drawing.lines) {
    if (!finite(l.line.start) || !finite(l.line.end)) continue;
    layers.get(layerOfLine(l))!.push({ kind: "line", points: [pt(l.line.start), pt(l.line.end)] });
  }

  for (const p of drawing.cutPolygons) {
    const outer = p.polygon.outer.filter(finite);
    if (outer.length < 3) continue;
    // Contorno de corte + relleno (hatch) cerrado con sus huecos.
    layers.get(LAYER_CUT)!.push({ kind: "polyline", points: outer.map(pt), closed: true });
    layers.get(LAYER_HATCH)!.push({
      kind: "polygon",
      rings: [outer.map(pt), ...p.polygon.holes.filter((h) => h.length >= 3 && h.every(finite)).map((h) => h.map(pt))],
    });
  }

  return [...layers].filter(([, e]) => e.length > 0).map(([name, entities]) => ({ name, entities }));
}
