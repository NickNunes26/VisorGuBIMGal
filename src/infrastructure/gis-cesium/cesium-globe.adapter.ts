import type { CoordinateReference } from "../../domain/coordinates";
import type { ModelId } from "../../domain/models";
import type { CoordinateServicePort } from "../../application/ports/coordinate-service.port";

export interface CesiumModelPlacement {
  modelId: ModelId;
  lonLatHeight: [number, number, number];
  headingRad: number;
}

/**
 * Módulo opcional de Globo 3D CesiumJS (Fase 2 — SPEC §3.2, §8.1).
 * No se carga en el arranque inicial; traduce referencias verificadas mediante `CoordinateServicePort`.
 */
export class CesiumGlobeAdapter {
  private initialized = false;
  private containerId: string | null = null;
  private readonly placements = new Map<ModelId, CesiumModelPlacement>();

  constructor(private readonly coordinateService: CoordinateServicePort) {}

  async initGlobe(containerId: string): Promise<void> {
    if (!containerId.trim()) {
      throw new Error("Cesium containerId is required");
    }
    this.containerId = containerId;
    this.initialized = true;
  }

  placeGeoreferencedModel(
    modelId: ModelId,
    ref: CoordinateReference | undefined,
    localOrigin: [number, number, number] = [0, 0, 0],
    elevationMeters = 0,
  ): CesiumModelPlacement | null {
    if (!this.initialized) {
      throw new Error("CesiumGlobeAdapter is not initialized");
    }
    if (!ref || ref.confidence === "unknown") {
      return null;
    }
    const lonLat = this.coordinateService.localToLonLat(ref, localOrigin);
    if (!lonLat) return null;

    const placement: CesiumModelPlacement = {
      modelId,
      lonLatHeight: [lonLat[0], lonLat[1], elevationMeters],
      headingRad: 0,
    };
    this.placements.set(modelId, placement);
    return placement;
  }

  removeModel(modelId: ModelId): void {
    this.placements.delete(modelId);
  }

  listPlacements(): CesiumModelPlacement[] {
    return [...this.placements.values()];
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getContainerId(): string | null {
    return this.containerId;
  }
}
