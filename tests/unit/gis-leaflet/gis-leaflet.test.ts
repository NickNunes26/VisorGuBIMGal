import { describe, expect, it } from "vitest";
import {
  LeafletGisMapAdapter,
  computeLocalObbCorners,
} from "../../../src/infrastructure/gis-leaflet";
import { CesiumGlobeAdapter } from "../../../src/infrastructure/gis-cesium";
import { MapSyncController } from "../../../src/ui/map";
import type { CoordinateServicePort } from "../../../src/application/ports/coordinate-service.port";
import type { ModelRecord } from "../../../src/domain/models";

const mockCoordService: CoordinateServicePort = {
  localToLonLat(ref, local) {
    if (ref.confidence === "unknown" || !ref.crsId) return null;
    // Simulación determinista: 1 metro ~ 1e-5 grados alrededor de Santiago (-8.5448, 42.8782)
    return [-8.5448 + local[0] * 1e-5, 42.8782 + local[1] * 1e-5];
  },
  lonLatToLocal(ref, lonLat) {
    if (ref.confidence === "unknown" || !ref.crsId) return null;
    return [(lonLat[0] + 8.5448) * 1e5, (lonLat[1] - 42.8782) * 1e5];
  },
};

describe("Dev 06 — LeafletGisMapAdapter, WMS resilience, OBB & MapSyncController", () => {
  it("initializes map container, switches basemaps (OSM / PNOA), and adds markers and polygons", () => {
    const calls: string[] = [];
    const adapter = new LeafletGisMapAdapter({
      engine: {
        createMap: (id) => calls.push(`init:${id}`),
        setTileLayer: (url) => calls.push(`tile:${url}`),
        addMarker: (latLon, label) => calls.push(`marker:${latLon.join(",")}:${label}`),
        addPolygon: (rings) => calls.push(`poly:${rings.length}`),
      },
    });

    adapter.initMap("gis-map-container");
    expect(adapter.getContainerId()).toBe("gis-map-container");
    expect(adapter.getActiveBasemap().id).toBe("osm-standard");

    const pnoa = adapter.setBasemap("ign-pnoa");
    expect(pnoa.label).toContain("PNOA");

    adapter.setMarker([-8.5448, 42.8782], "Proyecto Santiago");
    adapter.drawPolygon([
      [-8.5448, 42.8782],
      [-8.5446, 42.8782],
      [-8.5446, 42.8784],
      [-8.5448, 42.8784],
    ]);

    expect(adapter.getMarkers()).toHaveLength(1);
    expect(adapter.getPolygons()).toHaveLength(1);
    expect(calls).toContain("init:gis-map-container");
    expect(calls).toContain("marker:42.8782,-8.5448:Proyecto Santiago");
  });

  it("handles WMS CORS/network errors gracefully without crashing the viewer (SPEC §8.3, TC-010)", async () => {
    const warnings: string[] = [];
    const adapter = new LeafletGisMapAdapter({
      wmsProbe: async (url) => {
        if (url.includes("cors-blocked")) {
          throw new Error("CORS policy blocked WMS GetCapabilities");
        }
      },
      onWarning: (w) => warnings.push(w.reason),
    });

    adapter.initMap("map-div");
    await adapter.addWmsLayer("https://www.ign.es/wms-inspire/ign-base", "IGNBaseTodo");
    expect(adapter.getLayers()).toHaveLength(1);
    expect(adapter.getWarnings()).toHaveLength(0);

    await adapter.addWmsLayer("https://cors-blocked.example.org/wms", "Catastro");
    expect(adapter.getLayers()).toHaveLength(1);
    expect(adapter.getWarnings()).toHaveLength(1);
    expect(warnings[0]).toContain("CORS policy blocked");
  });

  it("projects georeferenced models with OBB footprint and rejects unverified CRS models (TC-009, RSK-05)", () => {
    const adapter = new LeafletGisMapAdapter();
    adapter.initMap("map-div");
    const sync = new MapSyncController(adapter, mockCoordService);

    const unverifiedModel: ModelRecord = {
      id: "m-local",
      fileName: "sin_crs.ifc",
      status: "ready",
      visible: true,
      units: "m",
      coordinateReference: { source: "unknown", confidence: "unknown" },
    };

    const resLocal = sync.syncModelToMap(unverifiedModel);
    expect(resLocal.georeferenced).toBe(false);
    expect(resLocal.warning).toContain("carece de referencia CRS verificada");
    expect(adapter.getMarkers()).toHaveLength(0);

    const verifiedModel: ModelRecord = {
      id: "m-geo",
      fileName: "edificio_utm29.ifc",
      status: "ready",
      visible: true,
      units: "m",
      coordinateReference: {
        crsId: "EPSG:25829",
        source: "ifc-map-conversion",
        confidence: "verified",
      },
    };

    const resGeo = sync.syncModelToMap(verifiedModel, [30, 15], [0, 0], Math.PI / 4);
    expect(resGeo.georeferenced).toBe(true);
    expect(resGeo.obbRingLonLat).toHaveLength(4);
    expect(adapter.getMarkers()).toHaveLength(1);
    expect(adapter.getPolygons()).toHaveLength(1);

    const viewportHtml = adapter.renderViewportHtml();
    expect(viewportHtml).toContain('class="gis-viewport"');
    expect(viewportHtml).toContain('class="gis-obb-footprint"');
    expect(viewportHtml).toContain('class="gis-marker"');
    expect(viewportHtml).toContain("edificio_utm29.ifc");
  });

  it("removes only the retired model's marker and footprint from the map", () => {
    const adapter = new LeafletGisMapAdapter();
    adapter.initMap("map-div");
    const sync = new MapSyncController(adapter, mockCoordService);
    const geo = (id: string, fileName: string): ModelRecord => ({
      id,
      fileName,
      status: "ready",
      visible: true,
      units: "m",
      coordinateReference: { crsId: "EPSG:25829", source: "ifc-map-conversion", confidence: "verified" },
    });

    sync.syncModelToMap(geo("a", "a.ifc"), [10, 10], [0, 0]);
    sync.syncModelToMap(geo("b", "b.ifc"), [10, 10], [100, 0]);
    expect(adapter.getMarkers()).toHaveLength(2);

    sync.unsyncModel("a");
    expect(adapter.getMarkers().map((m) => m.label)).toEqual(["b.ifc (EPSG:25829)"]);
    expect(adapter.getPolygons()).toHaveLength(1);
    expect(sync.getSyncedModel("a")).toBeUndefined();

    sync.unsyncModel("b");
    expect(adapter.getMarkers()).toHaveLength(0);
    expect(adapter.getPolygons()).toHaveLength(0);
  });

  it("computes rotated OBB corners accurately and supports optional CesiumGlobeAdapter", async () => {
    const corners = computeLocalObbCorners([10, 20], [10, 5], 0);
    expect(corners).toEqual([
      [10, 20],
      [20, 20],
      [20, 25],
      [10, 25],
    ]);

    const cesium = new CesiumGlobeAdapter(mockCoordService);
    await cesium.initGlobe("cesium-container");
    expect(cesium.isInitialized()).toBe(true);

    const placed = cesium.placeGeoreferencedModel(
      "m-geo",
      { crsId: "EPSG:25829", source: "ifc-map-conversion", confidence: "verified" },
      [0, 0, 0],
      258.4,
    );
    expect(placed?.lonLatHeight[2]).toBe(258.4);
    expect(cesium.listPlacements()).toHaveLength(1);
  });
});
