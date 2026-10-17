import type { ModelId } from "../models/ids";

export type DrawingEntity =
  | { kind: "line"; points: [number, number][] }
  | { kind: "polyline"; points: [number, number][]; closed: boolean }
  | { kind: "text"; position: [number, number]; text: string; height: number }
  | { kind: "polygon"; rings: [number, number][][] };

export interface DrawingLayer {
  name: string; // IFC-CUT, IFC-PROJECTION, IFC-HIDDEN, IFC-HATCH, ANNOTATIONS
  entities: DrawingEntity[];
}

export interface DrawingDocument {
  id: string;
  sourceModels: ModelId[];
  kind: "plan" | "section" | "elevation" | "orthographic";
  units: "m" | "mm";
  crsId?: string;
  layers: DrawingLayer[];
  metadata: Record<string, string>;
}

/** Plano Ax + By + Cz + D = 0 */
export interface SectionPlane {
  a: number;
  b: number;
  c: number;
  d: number;
}
