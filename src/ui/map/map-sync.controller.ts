import type { CoordinateServicePort } from "../../application/ports/coordinate-service.port";
import type { GisMapPort } from "../../application/ports/gis-map.port";
import type { ModelRecord } from "../../domain/models";
import { computeLocalObbCorners } from "../../infrastructure/gis-leaflet";

export type MapLayoutMode = "hidden" | "minimap" | "split-screen";

export interface ModelFootprintSyncResult {
  modelId: string;
  georeferenced: boolean;
  originLonLat?: [number, number];
  obbRingLonLat?: [number, number][];
  warning?: string;
}

/**
 * Controlador de vista sincronizada 2D/3D (`src/ui/map/` — Dev 06).
 * Vincula `ModelRecord` con `GisMapPort` usando exclusivamente `CoordinateServicePort` (SPEC §8.1, TC-009, RSK-05).
 */
export class MapSyncController {
  private layoutMode: MapLayoutMode = "split-screen";
  private readonly syncedModels = new Map<string, ModelFootprintSyncResult>();
  private readonly markerLabels = new Map<string, string>();

  constructor(
    private readonly gisMap: GisMapPort,
    private readonly coordinateService: CoordinateServicePort,
  ) {}

  setLayoutMode(mode: MapLayoutMode): void {
    this.layoutMode = mode;
  }

  getLayoutMode(): MapLayoutMode {
    return this.layoutMode;
  }

  /**
   * Proyecta el origen y la caja envolvente orientada (OBB) de un modelo en el mapa 2D
   * solo si tiene transformación CRS verificada o suministrada por usuario (TC-009).
   */
  syncModelToMap(
    model: ModelRecord,
    localFootprintSizeXY: [number, number] = [20, 12],
    localOriginXY: [number, number] = [0, 0],
    rotationRad = 0,
  ): ModelFootprintSyncResult {
    const ref = model.coordinateReference;
    if (!ref || ref.confidence === "unknown" || !ref.crsId) {
      const res: ModelFootprintSyncResult = {
        modelId: model.id,
        georeferenced: false,
        warning: `El modelo "${model.fileName}" carece de referencia CRS verificada; no se proyecta en el mapa GIS.`,
      };
      this.syncedModels.set(model.id, res);
      return res;
    }

    const originLonLat = this.coordinateService.localToLonLat(ref, [
      localOriginXY[0],
      localOriginXY[1],
      0,
    ]);
    if (!originLonLat) {
      const res: ModelFootprintSyncResult = {
        modelId: model.id,
        georeferenced: false,
        warning: `No se pudo transformar el origen del modelo "${model.fileName}" con CRS ${ref.crsId}.`,
      };
      this.syncedModels.set(model.id, res);
      return res;
    }

    const localCorners = computeLocalObbCorners(localOriginXY, localFootprintSizeXY, rotationRad);
    const obbRingLonLat: [number, number][] = [];
    for (const [lx, ly] of localCorners) {
      const pt = this.coordinateService.localToLonLat(ref, [lx, ly, 0]);
      if (pt) {
        obbRingLonLat.push(pt);
      }
    }

    const label = `${model.fileName} (${ref.crsId})`;
    this.markerLabels.set(model.id, label);
    this.gisMap.setMarker(originLonLat, label);
    if (obbRingLonLat.length >= 3) {
      this.gisMap.drawPolygon(obbRingLonLat);
    }

    const result: ModelFootprintSyncResult = {
      modelId: model.id,
      georeferenced: true,
      originLonLat,
      obbRingLonLat,
    };
    this.syncedModels.set(model.id, result);
    return result;
  }

  getSyncedModel(modelId: string): ModelFootprintSyncResult | undefined {
    return this.syncedModels.get(modelId);
  }

  /**
   * Retira el marcador y la huella OBB de un modelo. El puerto solo sabe borrar todo,
   * así que se limpian las capas superpuestas y se vuelven a dibujar los modelos restantes.
   */
  unsyncModel(modelId: string): void {
    if (!this.syncedModels.delete(modelId)) return;
    this.gisMap.clearOverlays();
    for (const [id, res] of this.syncedModels) {
      if (!res.georeferenced || !res.originLonLat) continue;
      this.gisMap.setMarker(res.originLonLat, this.markerLabels.get(id) ?? id);
      if (res.obbRingLonLat && res.obbRingLonLat.length >= 3) {
        this.gisMap.drawPolygon(res.obbRingLonLat);
      }
    }
    this.markerLabels.delete(modelId);
  }
}
