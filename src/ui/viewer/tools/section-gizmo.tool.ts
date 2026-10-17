import type { SectionPlane } from "../../../domain/drawings";
import type { BimRendererPort } from "../../../application/ports/bim-renderer.port";

export type SectionAxisPreset = "z-plan" | "x-section" | "y-section" | "custom";

export interface SectionGizmoState {
  enabled: boolean;
  axisPreset: SectionAxisPreset;
  elevationOrOffset: number;
  minRange: number;
  maxRange: number;
  flipped: boolean;
  plane: SectionPlane;
}

/**
 * Herramienta de Navegación y Gizmo/Slider de Sección 3D (`src/ui/viewer/tools/` — Dev 11).
 * Mantiene la ecuación del plano de corte $Ax + By + Cz + D = 0$ normalizada y sincroniza vistas de cámara.
 */
export class SectionGizmoTool {
  private enabled = false;
  private axisPreset: SectionAxisPreset = "z-plan";
  private elevationOrOffset = 1.2; // Altura estándar de corte de planta (1.20 m)
  private minRange = -10;
  private maxRange = 50;
  private flipped = false;
  private customPlane: SectionPlane = { a: 0, b: 0, c: 1, d: -1.2 };

  constructor(private readonly renderer?: BimRendererPort) {}

  setEnabled(enabled: boolean): SectionGizmoState {
    this.enabled = enabled;
    return this.getState();
  }

  setRange(min: number, max: number): SectionGizmoState {
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
      throw new Error("Invalid section range: min must be strictly less than max");
    }
    this.minRange = min;
    this.maxRange = max;
    this.elevationOrOffset = Math.min(max, Math.max(min, this.elevationOrOffset));
    return this.getState();
  }

  /**
   * Ajusta la cota o desplazamiento del plano interactivo (slider), acotado a `[minRange, maxRange]`.
   */
  setElevation(valueMeters: number): SectionGizmoState {
    if (!Number.isFinite(valueMeters)) {
      throw new Error("Section elevation must be a finite number");
    }
    this.elevationOrOffset = Math.min(this.maxRange, Math.max(this.minRange, valueMeters));
    return this.getState();
  }

  setAxisPreset(preset: SectionAxisPreset): SectionGizmoState {
    this.axisPreset = preset;
    return this.getState();
  }

  flipDirection(): SectionGizmoState {
    this.flipped = !this.flipped;
    return this.getState();
  }

  /**
   * Define un plano arbitrario $Ax + By + Cz + D = 0$ normalizando el vector normal $(A, B, C)$.
   */
  setCustomPlane(plane: SectionPlane): SectionGizmoState {
    const len = Math.hypot(plane.a, plane.b, plane.c);
    if (len < 1e-9) {
      throw new Error("Section plane normal (a, b, c) cannot be zero");
    }
    this.axisPreset = "custom";
    this.customPlane = {
      a: plane.a / len,
      b: plane.b / len,
      c: plane.c / len,
      d: plane.d / len,
    };
    return this.getState();
  }

  setCameraPreset(view: "orbit" | "top" | "front" | "fit-all"): void {
    this.renderer?.setCameraView(view);
  }

  getPlane(): SectionPlane {
    const sign = this.flipped ? -1 : 1;
    const offset = this.elevationOrOffset;
    switch (this.axisPreset) {
      case "z-plan":
        // Plano horizontal z = offset => 0*x + 0*y + 1*z - offset = 0
        return { a: 0, b: 0, c: sign * 1, d: -sign * offset };
      case "x-section":
        return { a: sign * 1, b: 0, c: 0, d: -sign * offset };
      case "y-section":
        return { a: 0, b: sign * 1, c: 0, d: -sign * offset };
      case "custom":
        return {
          a: sign * this.customPlane.a,
          b: sign * this.customPlane.b,
          c: sign * this.customPlane.c,
          d: sign * this.customPlane.d,
        };
    }
  }

  getState(): SectionGizmoState {
    return {
      enabled: this.enabled,
      axisPreset: this.axisPreset,
      elevationOrOffset: this.elevationOrOffset,
      minRange: this.minRange,
      maxRange: this.maxRange,
      flipped: this.flipped,
      plane: this.getPlane(),
    };
  }
}
